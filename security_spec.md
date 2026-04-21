# Security Specification - Yacht Labs

## Data Invariants
1. A **User Profile** must belong to the authenticated user. Roles (admin/user) cannot be self-assigned.
2. A **Project** must have an `ownerId` matching the creator's UID.
3. **Sub-resources** (Tasks, Documents, Chats, Missions) must belong to a valid Project and inherit permissions from the Project's `ownerId`.
4. **Deployments** must be linked to a valid Project.
5. **GitHub Installations** must be linked to a `userId`.
6. **GitHub Repo Connections** must be linked to a `projectId`.
7. **Marketplace Items** are globally readable but only writeable by Admins.
8. **PII** (emails) must be restricted to the owner or admins.

## The Dirty Dozen Payloads

### 1. Identity Spoofing (Project)
**Target:** `/projects/attacker_project`
**Payload:** `{ "name": "Stolen Project", "ownerId": "victim_uid" }`
**Expected:** PERMISSION_DENIED (User cannot create a project for another user).

### 2. Privilege Escalation (User Profile)
**Target:** `/users/my_uid`
**Payload:** `{ "uid": "my_uid", "email": "me@example.com", "role": "admin" }`
**Expected:** PERMISSION_DENIED (User cannot set their own role to admin).

### 3. Orphaned Resource (Task)
**Target:** `/projects/non_existent_project/tasks/task1`
**Payload:** `{ "title": "Ghost Task", "projectId": "non_existent_project", "ownerId": "my_uid" }`
**Expected:** PERMISSION_DENIED (Project must exist).

### 4. Cross-Project Injection (Document)
**Target:** `/projects/victim_project/documents/doc1`
**Payload:** `{ "title": "Injected Doc", "projectId": "victim_project", "ownerId": "attacker_uid", "content": "pwned" }`
**Expected:** PERMISSION_DENIED (Attacker does not own victim_project).

### 5. Shadow Field Update (Project)
**Target:** `/projects/my_project`
**Payload:** `{ "name": "Updated Name", "ownerId": "my_uid", "isVerified": true }`
**Expected:** PERMISSION_DENIED (isVerified is a shadow field, restricted schema).

### 6. PII Leak (User Profile)
**Target:** `get /users/victim_uid`
**Action:** Authenticated as `attacker_uid`.
**Expected:** PERMISSION_DENIED (Only owner or admin can read private profile data).

### 7. ID Poisoning (Deployment)
**Target:** `/deployments/` + "A" * 2000
**Payload:** `{ ... }`
**Expected:** PERMISSION_DENIED (ID too long).

### 8. State Shortcut (Task)
**Target:** `/projects/my_project/tasks/task1`
**Payload:** `{ "status": "done" }` (Current status is "todo", but bypassing logic)
**Expected:** PERMISSION_DENIED (Strict transition or field diffing).

### 9. Resource Exhaustion (Chat)
**Target:** `/projects/my_project/chats/chat1`
**Payload:** `{ "content": "very long string" * 10000 }`
**Expected:** PERMISSION_DENIED (Content size limit exceeded).

### 10. Unauthorized Listing (Deployments)
**Query:** `db.collection('deployments').where('authorId', '==', 'anybody')`
**Expected:** Rule must enforce `resource.data.ownerId == request.auth.uid` if list is allowed.

### 11. GitHub Installation Hijack
**Target:** `/github_installations/inst1`
**Payload:** `{ "userId": "victim_uid", "githubInstallationId": 123 }`
**Expected:** PERMISSION_DENIED (Cannot link installation to another user).

### 12. GitHub Repo Connection Poisoning
**Target:** `/github_repo_connections/conn1`
**Payload:** `{ "projectId": "victim_project", "repo": "malicious-repo" }`
**Expected:** PERMISSION_DENIED (Attacker doesn't own victim_project).
