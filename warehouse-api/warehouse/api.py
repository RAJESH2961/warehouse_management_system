from django.db import IntegrityError, OperationalError, transaction
from rest_framework import serializers, viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from accounts.api import CanOperate
from drf_spectacular.utils import extend_schema, inline_serializer
from .models import Location, Pallet, Shuttle


class PalletSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pallet
        fields = ['id', 'pallet_number', 'barcode', 'product_name', 'quantity', 'location', 'created_at', 'updated_at']


class LocationSerializer(serializers.ModelSerializer):
    pallet = PalletSerializer(read_only=True)

    class Meta:
        model = Location
        fields = ['id', 'code', 'row', 'column', 'is_transfer_point', 'pallet']


class LocationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Location.objects.select_related('pallet').all()
    serializer_class = LocationSerializer


class LoadSerializer(PalletSerializer):
    location = serializers.PrimaryKeyRelatedField(queryset=Location.objects.filter(is_transfer_point=False), allow_null=False, required=True)


@extend_schema(responses=LocationSerializer(many=True))
@api_view(['GET'])
def warehouse_map(request):
    return Response(LocationSerializer(Location.objects.select_related('pallet'), many=True).data)


@extend_schema(request=LoadSerializer, responses={201: PalletSerializer})
@api_view(['POST'])
@permission_classes([CanOperate])
def load(request):
    serializer = LoadSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            destination = Location.objects.select_for_update().get(pk=serializer.validated_data['location'].pk)
            if Pallet.objects.filter(location=destination).exists():
                raise serializers.ValidationError({'location': 'This location is occupied.'})
            pallet = serializer.save()
    except (IntegrityError, OperationalError):
        return Response({'detail': 'Stock changed concurrently or pallet identifiers already exist. Refresh and retry.'}, status=409)
    return Response(PalletSerializer(pallet).data, status=status.HTTP_201_CREATED)


class UnloadSerializer(serializers.Serializer):
    location = serializers.PrimaryKeyRelatedField(queryset=Location.objects.filter(is_transfer_point=False))


@extend_schema(request=UnloadSerializer, responses=inline_serializer('UnloadResult', fields={'detail': serializers.CharField()}))
@api_view(['POST'])
@permission_classes([CanOperate])
def unload(request):
    serializer = UnloadSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            location = Location.objects.select_for_update().get(pk=serializer.validated_data['location'].pk)
            pallet = Pallet.objects.select_for_update().filter(location=location).first()
            if pallet is None:
                raise serializers.ValidationError({'location': 'This location is already empty.'})
            pallet.location = None
            pallet.save(update_fields=['location', 'updated_at'])
    except OperationalError:
        return Response({'detail': 'Stock changed concurrently. Refresh and retry.'}, status=409)
    return Response({'detail': 'Pallet unloaded and archived.'})


class ShuttleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shuttle
        fields = ['identifier', 'status', 'battery_percentage', 'updated_at']


@extend_schema(responses=ShuttleSerializer(many=True))
@api_view(['GET'])
def shuttle(request):
    return Response(ShuttleSerializer(Shuttle.objects.order_by('identifier'), many=True).data)
