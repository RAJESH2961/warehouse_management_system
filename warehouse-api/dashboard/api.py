from datetime import timedelta
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from accounts.api import CanAudit
from warehouse.models import Pallet
from warehouse.api import PalletSerializer
from .models import OccupancyHistory
from rest_framework import serializers
from drf_spectacular.utils import extend_schema


class HistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OccupancyHistory
        fields = ['date', 'occupied_count', 'free_count']


class DashboardSerializer(serializers.Serializer):
    capacity = serializers.IntegerField()
    occupied_count = serializers.IntegerField()
    free_count = serializers.IntegerField()
    occupancy_percentage = serializers.FloatField()
    pallets = PalletSerializer(many=True)


@extend_schema(responses=DashboardSerializer)
@api_view(['GET'])
@permission_classes([CanAudit])
def dashboard(request):
    pallets = list(Pallet.objects.filter(location__isnull=False))
    occupied = len(pallets)
    return Response({'capacity': 24, 'occupied_count': occupied, 'free_count': 24 - occupied, 'occupancy_percentage': round(occupied / 24 * 100, 1), 'pallets': PalletSerializer(pallets, many=True).data})


@extend_schema(responses=HistorySerializer(many=True))
@api_view(['GET'])
@permission_classes([CanAudit])
def history(request):
    today = timezone.localdate()
    return Response(list(OccupancyHistory.objects.filter(date__range=(today - timedelta(days=6), today)).values('date', 'occupied_count', 'free_count')))
