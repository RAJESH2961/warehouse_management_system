from django.db import models


class OccupancyHistory(models.Model):
    date = models.DateField(unique=True)
    occupied_count = models.PositiveSmallIntegerField()
    free_count = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ['date']
        constraints = [models.CheckConstraint(condition=models.Q(occupied_count__lte=24, free_count__lte=24, free_count=24 - models.F('occupied_count')), name='history_capacity')]

# Create your models here.
