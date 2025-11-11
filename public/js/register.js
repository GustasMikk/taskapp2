function getCookie(name) {
  return document.cookie.split('; ')
    .find(r => r.startsWith(name + '='))?.split('=')[1];
}

async function ensureCsrf() {
  await fetch('/sanctum/csrf-cookie', {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' }
  });
}

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('message');

  await ensureCsrf();

  const xsrf = decodeURIComponent(getCookie('XSRF-TOKEN') || '');

  const body = {
    name: e.target.name.value,
    email: e.target.email.value,
    password: e.target.password.value
  };

  const res = await fetch('/api/register', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-XSRF-TOKEN': xsrf
    },
    body: JSON.stringify(body)
  });

  let json = {};
  try { json = await res.json(); } catch {}

  if (res.ok) {
    msg.textContent = 'Registration successful!';
  }
});
