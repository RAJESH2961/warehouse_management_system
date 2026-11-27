from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from .models import User


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'ADMIN'


class CanOperate(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('ADMIN', 'TECHNICIAN')


class CanAudit(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('ADMIN', 'AUDITOR')


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)

    class Meta:
        model = User
        fields = ['id', 'username', 'role', 'is_active', 'password']

    def validate(self, attrs):
        if self.instance is None and not attrs.get('password'):
            raise serializers.ValidationError({'password': 'Password is required.'})
        if 'role' in attrs and attrs['role'] not in ('AUDITOR', 'TECHNICIAN'):
            raise serializers.ValidationError({'role': 'Only AUDITOR or TECHNICIAN can be assigned through this API.'})
        if 'password' in attrs:
            candidate = self.instance or User(username=attrs.get('username', ''))
            try:
                validate_password(attrs['password'], candidate)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({'password': exc.messages})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password is not None:
            instance.set_password(password)
        instance.save()
        return instance


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [IsAdmin]
    queryset = User.objects.order_by('id')
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def update(self, request, *args, **kwargs):
        with transaction.atomic():
            admins = list(User.objects.select_for_update().filter(role='ADMIN', is_active=True).order_by('id'))
            instance = self.get_object()
            losing_admin = request.data.get('is_active') is False or request.data.get('role', instance.role) != 'ADMIN'
            if instance.role == 'ADMIN' and instance.is_active and losing_admin and len(admins) <= 1:
                raise serializers.ValidationError({'detail': 'The final active administrator cannot be deactivated or demoted.'})
            return super().update(request, *args, **kwargs)

    @action(detail=True, methods=['post'], url_path='reset-password')
    def reset_password(self, request, pk=None):
        if not request.data.get('password'):
            raise serializers.ValidationError({'password': 'Password is required.'})
        serializer = self.get_serializer(self.get_object(), data={'password': request.data['password']}, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'detail': 'Password reset.'})
