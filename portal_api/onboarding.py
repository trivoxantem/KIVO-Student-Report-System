from urllib.parse import urlencode

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode


def prepare_invitation(profile, role):
    user = profile.user
    if (
        user is not None
        and user.is_active
        and user.has_usable_password()
    ):
        raise ValueError('This account is already active.')

    if user is None:
        user_model = get_user_model()
        base_username = f'kivo-{role}-{profile.pk}'
        username = base_username
        suffix = 1
        while user_model.objects.filter(username=username).exists():
            username = f'{base_username}-{suffix}'
            suffix += 1
        user = user_model.objects.create_user(
            username=username,
            email=profile.email,
            first_name=profile.first_name,
            last_name=profile.last_name,
            is_active=False,
        )
        profile.user = user
        profile.save(update_fields=('user',))

    user.email = profile.email
    user.first_name = profile.first_name
    user.last_name = profile.last_name
    user.is_active = False
    user.set_unusable_password()
    user.save()

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    query = urlencode({'uid': uid, 'token': token})
    return {
        'username': user.get_username(),
        'email': profile.email,
        'activation_url': f'/activate-account?{query}',
    }
