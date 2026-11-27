from django.db import models
from django.contrib.auth.models import AbstractUser


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = 'ADMIN'
        AUDITOR = 'AUDITOR'
        TECHNICIAN = 'TECHNICIAN'

    role = models.CharField(max_length=12, choices=Role.choices, default=Role.TECHNICIAN)

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(role__in=['ADMIN', 'AUDITOR', 'TECHNICIAN']), name='valid_user_role')]

# Create your models here.
