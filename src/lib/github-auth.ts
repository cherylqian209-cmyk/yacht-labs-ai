import jwt from 'jsonwebtoken';
import { Octokit } from '@octokit/rest';

export function createGithubAppJwt() {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!appId || !privateKey) {
    throw new Error('GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY is missing');
  }

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iat: now - 60, // Issued at time, 60 seconds in the past to allow for clock drift
    exp: now + (10 * 60), // Expires in 10 minutes
    iss: appId,
  };

  return jwt.sign(payload, privateKey, { algorithm: 'RS256' });
}

export async function getInstallationAccessToken(installationId: number) {
  const appJwt = createGithubAppJwt();
  const octokit = new Octokit({
    auth: appJwt,
  });

  const { data } = await octokit.rest.apps.createInstallationAccessToken({
    installation_id: installationId,
  });

  return {
    token: data.token,
    expiresAt: data.expires_at,
    permissions: data.permissions,
    repositories: data.repositories,
  };
}

export async function listInstallationRepos(installationId: number) {
  const { token } = await getInstallationAccessToken(installationId);
  const octokit = new Octokit({ auth: token });
  const { data } = await octokit.rest.apps.listReposAccessibleToInstallation();
  return data.repositories;
}

export async function getRepoMetadata(installationId: number, owner: string, repo: string) {
  const { token } = await getInstallationAccessToken(installationId);
  const octokit = new Octokit({ auth: token });
  const { data } = await octokit.rest.repos.get({ owner, repo });
  return data;
}

export async function createRepoFromInstallation(installationId: number, repoName: string, description: string, isPrivate: boolean) {
  const { token } = await getInstallationAccessToken(installationId);
  const octokit = new Octokit({ auth: token });
  
  // Need to check if it's an org or user installation to know where to create
  const appOctokit = new Octokit({ auth: createGithubAppJwt() });
  const { data: installation } = await appOctokit.rest.apps.getInstallation({ installation_id: installationId });
  
  if ((installation.account as any)?.type === 'Organization') {
     const { data } = await octokit.rest.repos.createInOrg({
       org: (installation.account as any).login,
       name: repoName,
       description,
       private: isPrivate,
       auto_init: true
     });
     return data;
  } else {
    // Note: For personal accounts, tokens from installations usually have context
    // but the API createForAuthenticatedUser might fail if the token doesn't represent a 'user' session.
    // However, GitHub App installation tokens can create repos in the account they are installed in.
    const { data } = await octokit.rest.repos.createForAuthenticatedUser({
      name: repoName,
      description,
      private: isPrivate,
      auto_init: true
    });
    return data;
  }
}

export async function getExistingFileSha(octokit: Octokit, owner: string, repo: string, path: string, branch?: string) {
  try {
    const { data }: any = await octokit.rest.repos.getContent({
      owner,
      repo,
      path,
      ref: branch
    });
    return data.sha;
  } catch (e) {
    return null;
  }
}

export async function upsertFileToRepo(octokit: Octokit, owner: string, repo: string, path: string, content: string, message: string, branch?: string) {
  const sha = await getExistingFileSha(octokit, owner, repo, path, branch);
  
  return octokit.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message,
    content: Buffer.from(content).toString('base64'),
    sha,
    branch
  });
}

export async function pushProjectFilesToRepo(installationId: number, owner: string, repo: string, files: Array<{ path: string; content: string }>, commitMessage: string, branch: string = 'main') {
  const { token } = await getInstallationAccessToken(installationId);
  const octokit = new Octokit({ auth: token });
  
  const results = [];
  for (const file of files) {
    const result = await upsertFileToRepo(octokit, owner, repo, file.path, file.content, commitMessage, branch);
    results.push(result);
  }
  return results;
}
