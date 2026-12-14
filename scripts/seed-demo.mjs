// Creates (or updates) two confirmed demo accounts plus a shared sample document.
// Passwords come from the environment — nothing is hardcoded or committed.
//   DEMO_PASSWORD=... npm run seed:demo
// Optional: DEMO_OWNER_EMAIL, DEMO_COLLAB_EMAIL
import { admin, signedIn } from "./_env.mjs";

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 10) {
  console.error("Set DEMO_PASSWORD (10+ characters) to seed demo accounts.");
  process.exit(1);
}
const accounts = [
  { email: process.env.DEMO_OWNER_EMAIL ?? "avery.demo@example.com", name: "Avery Demo" },
  { email: process.env.DEMO_COLLAB_EMAIL ?? "morgan.demo@example.com", name: "Morgan Demo" },
];

async function ensureUser({ email, name }) {
  const { data: list, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  const existing = list.users.find((u) => u.email === email);
  if (existing) {
    await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
    return existing.id;
  }
  const { data, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (createErr) throw createErr;
  return data.user.id;
}

const [ownerId, collabId] = [await ensureUser(accounts[0]), await ensureUser(accounts[1])];
const owner = await signedIn(accounts[0].email, password);

const { data: existing } = await owner.from("documents").select("id").eq("title", "Welcome to Ajaia Workspace");
if (!existing?.length) {
  const t = (text, marks) => ({ type: "text", text, ...(marks ? { marks: marks.map((type) => ({ type })) } : {}) });
  const p = (...content) => ({ type: "paragraph", content });
  const li = (...content) => ({ type: "listItem", content: [p(...content)] });
  const content = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [t("Welcome to Ajaia Workspace")] },
      p(t("This document is owned by "), t("Avery", ["bold"]), t(" and shared with "), t("Morgan", ["bold"]), t(" as an editor.")),
      { type: "heading", attrs: { level: 2 }, content: [t("Try it")] },
      {
        type: "bulletList",
        content: [
          li(t("Format text with the toolbar or "), t("keyboard shortcuts", ["italic"])),
          li(t("Watch the save indicator — changes persist automatically")),
          li(t("Open the Share dialog to change access or revoke it", ["underline"])),
        ],
      },
    ],
  };
  const { data: doc, error } = await owner
    .from("documents")
    .insert({ title: "Welcome to Ajaia Workspace", content, owner_id: ownerId })
    .select("id")
    .single();
  if (error) throw error;
  const { error: shareErr } = await owner
    .from("document_shares")
    .insert({ document_id: doc.id, shared_with_user_id: collabId, permission: "editor" });
  if (shareErr) throw shareErr;
}

console.log("Demo accounts ready:");
for (const a of accounts) console.log(`  ${a.name}: ${a.email}`);
console.log("Password: the DEMO_PASSWORD you provided (not printed).");
