document.getElementById('sign-in').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget, submit = form.querySelector('button');
  submit.disabled = true;
  try {
    const response = await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:form.elements.key.value})});
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    location.reload();
  } catch (error) {
    document.getElementById('error').textContent = error.message;
    submit.disabled = false;
  }
});
