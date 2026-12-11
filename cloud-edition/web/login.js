document.getElementById('sign-in').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const feedback = document.getElementById('error');
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    const response = await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:form.elements.key.value})});
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    if (result.role === 'admin' && !location.hash) {
      location.assign('/cloud');
      return;
    }
    if (!location.hash) history.replaceState(null,'','/#cameras');
    location.reload();
  } catch (error) {
    feedback.textContent = error.message;
    submit.disabled = false;
  }
});
