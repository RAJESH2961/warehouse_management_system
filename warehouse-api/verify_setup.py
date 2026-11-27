import os
import subprocess
import sys
import tempfile
from pathlib import Path


def main():
    root = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory(prefix='warehouse-verification-') as directory:
        env = {**os.environ, 'SQLITE_PATH': str(Path(directory) / 'fresh.sqlite3')}
        for arguments in (['migrate', '--noinput'], ['seed_demo'], ['seed_demo'], ['check'], ['makemigrations', '--check', '--dry-run']):
            subprocess.run([sys.executable, str(root / 'manage.py'), *arguments], env=env, cwd=root, check=True)
        env['DJANGO_SETTINGS_MODULE'] = 'config.settings'
        subprocess.run([sys.executable, '-c', "import django; django.setup(); from warehouse.models import Location, Shuttle; from accounts.models import User; from dashboard.models import OccupancyHistory; assert Location.objects.count() == 25; assert Location.objects.filter(is_transfer_point=False).count() == 24; assert Shuttle.objects.count() == 1; assert OccupancyHistory.objects.count() == 7; assert User.objects.count() == 3; print('Fresh database and repeated seed assertions passed.')"], env=env, cwd=root, check=True)


if __name__ == '__main__':
    main()
