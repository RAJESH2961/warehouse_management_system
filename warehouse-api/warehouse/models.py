from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator


class Location(models.Model):
    code = models.CharField(max_length=2, unique=True)
    row = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    column = models.CharField(max_length=1)
    is_transfer_point = models.BooleanField(default=False)

    class Meta:
        ordering = ['row', 'column']
        constraints = [models.UniqueConstraint(fields=['row', 'column'], name='unique_grid_position'), models.CheckConstraint(condition=models.Q(row__gte=1, row__lte=5, column__in=list('ABCDE')), name='valid_grid_position'), models.CheckConstraint(condition=(models.Q(code='A1', is_transfer_point=True) | (~models.Q(code='A1') & models.Q(is_transfer_point=False))), name='transfer_is_a1')]


class Pallet(models.Model):
    pallet_number = models.CharField(max_length=100, unique=True)
    barcode = models.CharField(max_length=100, unique=True)
    product_name = models.CharField(max_length=200)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    location = models.OneToOneField(Location, null=True, blank=True, on_delete=models.PROTECT, related_name='pallet')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(quantity__gt=0), name='positive_quantity')]


class Shuttle(models.Model):
    identifier = models.CharField(max_length=50, unique=True)
    status = models.CharField(max_length=30, default='IDLE')
    battery_percentage = models.PositiveSmallIntegerField(validators=[MaxValueValidator(100)])
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(battery_percentage__gte=0, battery_percentage__lte=100), name='battery_range')]

# Create your models here.
