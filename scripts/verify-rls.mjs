// End-to-end authorization check against the real Supabase database.
// Creates three throwaway confirmed users, exercises every access rule with
// their own (RLS-bound) sessions, then deletes them. Run: npm run verify:rls
import { randomBytes, randomUUID } from "node:crypto";
import { admin, anonClient, signedIn } from "./_env.mjs";

const run = randomBytes(4).toString("hex");
const password = randomBytes(18).toString("base64url");
const users = {};
let failures = 0;
let passes = 0;

function check(name, ok, detail = "") {
  if (ok) passes++;
  else failures++;
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${name}${!ok && detail ? ` — ${detail}` : ""}`);
}

async function makeUser(label) {
  const email = `rls-${label}-${run}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `RLS ${label.toUpperCase()}` },
  });
  if (error) throw error;
  users[label] = { id: data.user.id, email, client: await signedIn(email, password) };
}

try {
  console.log(`Run ${run}: creating test users…`);
  await makeUser("a");
  await makeUser("b");
  await makeUser("c");
  const { a, b, c } = users;

  console.log("\nProfiles");
  const { data: profA } = await a.client.from("profiles").select("id, email").eq("id", a.id);
  check("profile auto-created by trigger and readable by its owner", profA?.length === 1 && profA[0].email === a.email);
  const { data: allProfiles } = await a.client.from("profiles").select("id");
  check("users cannot enumerate unrelated profiles", allProfiles?.length === 1, `saw ${allProfiles?.length}`);
  const { data: lookup } = await a.client.rpc("find_profile_by_email", { lookup_email: b.email.toUpperCase() });
  check("exact email lookup finds a registered user (case-insensitive)", lookup?.[0]?.id === b.id);
  const { data: anonLookup, error: anonLookupErr } = await anonClient().rpc("find_profile_by_email", { lookup_email: b.email });
  check("anonymous callers cannot look up users", Boolean(anonLookupErr) || !anonLookup?.length);
  const { error: emailChangeErr } = await a.client.from("profiles").update({ email: "x@example.com" }).eq("id", a.id);
  check("users cannot change their profile email column", Boolean(emailChangeErr));

  console.log("\nDocument ownership");
  const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "secret" }] }] };
  const { data: doc, error: createErr } = await a.client
    .from("documents")
    .insert({ title: "A's doc", content, owner_id: a.id })
    .select("id, owner_id, version")
    .single();
  check("owner can create a document", !createErr && doc?.owner_id === a.id, createErr?.message);
  const docId = doc.id;

  const { error: spoofErr } = await b.client.from("documents").insert({ title: "spoof", content, owner_id: a.id });
  check("cannot create a document owned by someone else", Boolean(spoofErr));

  const { data: bSees } = await b.client.from("documents").select("id").eq("id", docId);
  check("unshared user cannot read the document (IDOR)", bSees?.length === 0);
  const { data: bUpd } = await b.client.from("documents").update({ title: "pwned" }).eq("id", docId).select("id");
  check("unshared user cannot update the document", !bUpd?.length);
  const { data: bShareSelf, error: bShareSelfErr } = await b.client
    .from("document_shares")
    .insert({ document_id: docId, shared_with_user_id: b.id, permission: "editor" })
    .select("id");
  check("unshared user cannot grant themselves access", Boolean(bShareSelfErr) || !bShareSelf?.length);
  const { data: anonDocs } = await anonClient().from("documents").select("id");
  check("anonymous users see no documents", !anonDocs?.length);

  console.log("\nViewer");
  const { error: shareErr } = await a.client
    .from("document_shares")
    .insert({ document_id: docId, shared_with_user_id: b.id, permission: "viewer" });
  check("owner can share as viewer", !shareErr, shareErr?.message);
  const { data: bRead } = await b.client.from("documents").select("id, content").eq("id", docId);
  check("viewer can read the document", bRead?.length === 1 && bRead[0].content.content[0].content[0].text === "secret");
  const { data: vUpd } = await b.client.from("documents").update({ content }).eq("id", docId).select("id");
  check("viewer cannot edit content", !vUpd?.length);
  const { data: vRename } = await b.client.from("documents").update({ title: "renamed" }).eq("id", docId).select("id");
  check("viewer cannot rename", !vRename?.length);
  const { data: vEsc } = await b.client
    .from("document_shares")
    .update({ permission: "editor" })
    .eq("document_id", docId)
    .eq("shared_with_user_id", b.id)
    .select("id");
  check("viewer cannot upgrade their own permission", !vEsc?.length);
  const { data: vInvite, error: vInviteErr } = await b.client
    .from("document_shares")
    .insert({ document_id: docId, shared_with_user_id: c.id, permission: "viewer" })
    .select("id");
  check("viewer cannot share with others", Boolean(vInviteErr) || !vInvite?.length);
  const { data: ownerProfile } = await b.client.from("profiles").select("id").eq("id", a.id);
  check("collaborator can see the owner's profile", ownerProfile?.length === 1);
  const { data: cDoc } = await c.client.from("documents").select("id").eq("id", docId);
  check("third user still cannot read it", cDoc?.length === 0);

  console.log("\nEditor");
  const { error: upErr } = await a.client
    .from("document_shares")
    .update({ permission: "editor" })
    .eq("document_id", docId)
    .eq("shared_with_user_id", b.id);
  check("owner can change permission to editor", !upErr, upErr?.message);
  const edited = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "edited by B" }] }] };
  const { data: eUpd, error: eUpdErr } = await b.client
    .from("documents")
    .update({ content: edited })
    .eq("id", docId)
    .select("version");
  check("editor can edit content (version bumps)", eUpd?.length === 1 && eUpd[0].version === doc.version + 1, eUpdErr?.message);
  const { error: ownErr } = await b.client.from("documents").update({ owner_id: b.id }).eq("id", docId);
  check("editor cannot take ownership", Boolean(ownErr));
  const { error: ownErrA } = await a.client.from("documents").update({ owner_id: b.id }).eq("id", docId);
  check("even the owner cannot transfer ownership via the API", Boolean(ownErrA));
  const { error: verErr } = await b.client.from("documents").update({ version: 999 }).eq("id", docId);
  check("clients cannot set the version column", Boolean(verErr));
  const { data: eDel } = await b.client.from("documents").delete().eq("id", docId).select("id");
  check("editor cannot delete", !eDel?.length);
  const { data: eInvite, error: eInviteErr } = await b.client
    .from("document_shares")
    .insert({ document_id: docId, shared_with_user_id: c.id, permission: "editor" })
    .select("id");
  check("editor cannot grant access to others", Boolean(eInviteErr) || !eInvite?.length);
  const { data: eShares } = await b.client.from("document_shares").select("shared_with_user_id").eq("document_id", docId);
  check("editor only sees their own share row", eShares?.length === 1 && eShares[0].shared_with_user_id === b.id);

  console.log("\nStale write protection");
  const { data: stale } = await a.client
    .from("documents")
    .update({ content })
    .eq("id", docId)
    .eq("version", doc.version) // outdated base version
    .select("id");
  check("a write based on an outdated version matches no rows", !stale?.length);

  console.log("\nRevocation");
  const { error: revErr } = await a.client
    .from("document_shares")
    .delete()
    .eq("document_id", docId)
    .eq("shared_with_user_id", b.id);
  check("owner can revoke access", !revErr, revErr?.message);
  const { data: afterRevoke } = await b.client.from("documents").select("id").eq("id", docId);
  check("revoked user can no longer read the document", afterRevoke?.length === 0);
  const { data: afterRevokeUpd } = await b.client.from("documents").update({ content }).eq("id", docId).select("id");
  check("revoked user can no longer write", !afterRevokeUpd?.length);

  console.log("\nValidation");
  const { error: badContent } = await a.client.from("documents").insert({ title: "bad", content: { type: "nope" }, owner_id: a.id });
  check("database rejects non-Tiptap content", Boolean(badContent));
  const { error: selfShare } = await a.client
    .from("document_shares")
    .insert({ document_id: docId, shared_with_user_id: a.id, permission: "editor" });
  check("owner cannot share with themselves", Boolean(selfShare));
  const { data: ghost } = await a.client.from("documents").select("id").eq("id", randomUUID());
  check("random ids return nothing", ghost?.length === 0);
} catch (err) {
  failures++;
  console.error("\nUnexpected error:", err);
} finally {
  for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id);
  console.log(`\n${passes} passed, ${failures} failed. Test users removed.`);
  process.exit(failures ? 1 : 0);
}
