import os
from datetime import timedelta
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from accounts.models import User
from warehouse.models import Location, Shuttle
from dashboard.models import OccupancyHistory


class Command(BaseCommand):
    help = 'Idempotently seed demo users, grid, shuttle and synthetic history.'

    @transaction.atomic
    def handle(self, *args, **options):
        credentials = []
        for role in ('ADMIN', 'AUDITOR', 'TECHNICIAN'):
            username = os.getenv(f'EVAL_{role}_USERNAME')
            password = os.getenv(f'EVAL_{role}_PASSWORD')
            if not username or not password:
                raise CommandError(f'EVAL_{role}_USERNAME and EVAL_{role}_PASSWORD are required.')
            credentials.append((role, username, password))
        if len({item[1] for item in credentials}) != 3:
            raise CommandError('Demo usernames must be distinct.')
        for role, username, password in credentials:
            user = User.objects.filter(username=username).first()
            marker = f'demo-{role.lower()}@warehouse.invalid'
            if user and user.email != marker:
                raise CommandError(f'Username collision with a non-demo account: {username}')
            if user is None:
                user = User(username=username, email=marker)
            user.role = role
            user.is_active = True
            user.set_password(password)
            user.save()
        for row in range(1, 6):
            for column in 'ABCDE':
                code = f'{column}{row}'
                Location.objects.get_or_create(code=code, defaults={'row': row, 'column': column, 'is_transfer_point': code == 'A1'})
        Shuttle.objects.get_or_create(identifier='SH-01', defaults={'status': 'IDLE', 'battery_percentage': 86})
        today = timezone.localdate()
        for offset in range(7):
            date = today - timedelta(days=offset)
            occupied = (date.toordinal() * 7) % 25
            OccupancyHistory.objects.get_or_create(date=date, defaults={'occupied_count': occupied, 'free_count': 24 - occupied})
        self.stdout.write(self.style.SUCCESS('Demo seed complete. History is synthetic; existing stock preserved.'))
