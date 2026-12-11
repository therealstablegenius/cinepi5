const byId = (id) => document.getElementById(id);
const connection = byId("connection");
const active = byId("active");
const inventory = byId("inventory");
const browse = byId("browse");
const upload = byId("upload");
let connections = [];

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function post(body) {
  return { method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body) };
}

function route(action, params) {
  return "/api/cloud/" + action + "?" + new URLSearchParams(params);
}

function selected() {
  return connections.find((entry) => String(entry.id) === active.value);
}

function setProvider() {
  const azure = connection.elements.provider.value === "azure";
  byId("scope-label").textContent = azure ? "Storage account" : "Region";
  byId("target-label").textContent = azure ? "Blob container" : "S3 bucket";
  byId("profile-label").textContent = azure ? "Subscription ID (for inventory)" : "AWS profile (optional)";
  connection.elements.scope.placeholder = azure ? "studioarchive" : "us-east-1";
}

function showSelection() {
  const entry = selected();
  const service = inventory.elements.service;
  const list = entry?.provider === "aws"
    ? {lambda: "AWS Lambda", sqs: "Amazon SQS", medialive: "AWS Elemental MediaLive", ec2: "Amazon EC2"}
    : entry?.profile ? {resources: "Azure subscription resources"} : {};
  service.replaceChildren(...Object.entries(list).map(([key, label]) => new Option(label, key)));
  for (const form of [browse, upload]) form.querySelector("button").disabled = !entry;
  inventory.querySelector("button").disabled = !service.value;
  byId("remove").disabled = !entry;
  byId("files").replaceChildren();
  byId("resources").replaceChildren();
  byId("storage-status").textContent = entry ? "Ready to test " + entry.target + "." : "Choose a connection to browse its storage.";
  byId("inventory-status").textContent = entry?.provider === "azure" && !entry.profile
    ? "Save an Azure subscription ID to enable service inventory." : "";
  if (entry) {
    for (const field of ["label", "provider", "scope", "target", "profile"]) connection.elements[field].value = entry[field];
    setProvider();
  }
}

async function refresh(preferredLabel) {
  const data = await request("/api/cloud/connections");
  const previous = active.value;
  connections = data.items;
  active.replaceChildren(...connections.map((entry) => new Option(entry.label, entry.id)));
  const preferred = connections.find((entry) => entry.label === preferredLabel || String(entry.id) === previous);
  if (preferredLabel) {
    const saved = connections.find((entry) => entry.label === preferredLabel);
    if (saved) active.value = String(saved.id);
  } else if (preferred) active.value = String(preferred.id);
  active.disabled = !connections.length;
  showSelection();
}

function submit(form, status, action, pending = "Working…") {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    status.textContent = pending;
    try {
      await action();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = form !== connection && form !== byId("sign-out") &&
        (!selected() || (form === inventory && !inventory.elements.service.value));
    }
  });
}

function render(result, list, status, format) {
  list.replaceChildren(...result.items.map((item) => {
    const row = document.createElement("li");
    row.textContent = format(item);
    return row;
  }));
  status.textContent = result.items.length
    ? `Showing ${result.items.length} result(s).${result.more ? " Additional results exist." : ""}`
    : "Connection succeeded. No results found.";
}

connection.elements.provider.addEventListener("change", setProvider);
active.addEventListener("change", showSelection);
submit(connection, byId("status"), async () => {
  const data = Object.fromEntries(new FormData(connection));
  await request("/api/cloud/connections", post(data));
  await refresh(data.label.trim());
  byId("setup").open = false;
  byId("status").textContent = "Connection saved. Use Test and browse to verify access.";
});
byId("remove").addEventListener("click", async () => {
  const entry = selected();
  if (!entry || !window.confirm(`Remove “${entry.label}” from CinePi5?`)) return;
  try {
    await request(route("remove", {id: entry.id}), post({}));
    connection.reset();
    setProvider();
    await refresh();
    if (!connections.length) byId("setup").open = true;
    byId("status").textContent = "Connection removed.";
  } catch (error) {
    byId("status").textContent = error.message;
  }
});
submit(browse, byId("storage-status"), async () => {
  const id = active.value;
  byId("files").replaceChildren();
  const result = await request(route("files", {id, prefix: browse.elements.prefix.value}));
  if (id === active.value) render(result, byId("files"), byId("storage-status"),
    (item) => `${item.name} · ${new Intl.NumberFormat().format(item.size)} bytes`);
});
submit(upload, byId("storage-status"), async () => {
  const file = upload.elements.file.files[0];
  if (!file || file.size < 1 || file.size > 104857600) throw new Error("Choose a file between 1 byte and 100 MiB.");
  const id = active.value;
  const key = upload.elements.key.value.trim() || file.name;
  await request(route("upload", {id, key}), {
    method: "POST", headers: {"Content-Type": "application/octet-stream"}, body: file,
  });
  upload.reset();
  byId("status").textContent = "Uploaded " + key + ".";
  if (id === active.value) browse.requestSubmit();
}, "Uploading…");
submit(inventory, byId("inventory-status"), async () => {
  const id = active.value;
  byId("resources").replaceChildren();
  const result = await request(route("services", {id, service: inventory.elements.service.value}));
  if (id === active.value) render(result, byId("resources"), byId("inventory-status"),
    (item) => [item.name, item.type, item.location].filter(Boolean).join(" · "));
});
submit(byId("sign-out"), byId("status"), async () => {
  await request("/api/logout", post({}));
  location.assign("/");
});
refresh().then(() => { byId("setup").open = !connections.length; }).catch((error) => {
  byId("status").textContent = error.message;
});
