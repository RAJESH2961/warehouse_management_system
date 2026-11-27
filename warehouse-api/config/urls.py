"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.contrib import admin
from django.urls import path

from django.urls import include
from django.http import JsonResponse
from django.db import connection
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from drf_spectacular.utils import extend_schema
from accounts.api import UserViewSet, UserSerializer
from warehouse.api import LocationViewSet, warehouse_map, load, unload, shuttle
from dashboard.api import dashboard, history


@extend_schema(responses=UserSerializer)
@api_view(['GET'])
def me(request):
    return Response(UserSerializer(request.user).data)


def health(request):
    with connection.cursor() as cursor:
        cursor.execute('SELECT 1')
    return JsonResponse({'status': 'ok'})


router = DefaultRouter()
router.register('users', UserViewSet)
router.register('warehouse/locations', LocationViewSet)
urlpatterns = [
    path('health/', health),
    path('api/auth/login/', TokenObtainPairView.as_view()),
    path('api/auth/refresh/', TokenRefreshView.as_view()),
    path('api/auth/me/', me),
    path('api/warehouse/map/', warehouse_map),
    path('api/warehouse/load/', load),
    path('api/warehouse/unload/', unload),
    path('api/shuttle/', shuttle),
    path('api/dashboard/', dashboard),
    path('api/dashboard/history/', history),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema')),
    path('api/', include(router.urls)),
]
