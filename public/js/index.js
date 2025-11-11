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

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = document.getElementById('message');

  await ensureCsrf();

  const res = await fetch('/api/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-XSRF-TOKEN': decodeURIComponent(getCookie('XSRF-TOKEN') || '')
    },
    body: JSON.stringify({
      name: f.name.value,
      password: f.password.value
    })
  });

  const j = await res.json().catch(() => ({}));

  if (res.ok) {
    msg.textContent = 'Login successful!';
    setTimeout(() => (window.location.href = '/tasks'), 500);
  } else {
    msg.textContent = `Username or password is incorrect.`;
  }
});

