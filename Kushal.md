You can connect **Obsidian with GitHub** using the Obsidian Git community plugin. This lets you synchronize your Obsidian notes with a GitHub repository.

The basic architecture:

**Obsidian (Local Vault)**

Your notes and Markdown files

**Git Sync**

Commit, pull and push

**GitHub Repository**

Remote backup and synchronization

## **Step 1. Install Git plugin in Obsidian**

1. Open **Settings**.
    
2. Navigate to **Community plugins**.
    
3. Enable Community plugins if disabled.
    
4. Click **Browse**.
    
5. Search for `Obsidian Git`.
    
6. Install and enable it.
    

[How I am Using Git and Obsidian for Note Version Management](https://images.openai.com/static-rsc-4/Eg3lbAI7VgUqeiS7_-xJuqo-MzoKAC5o3bm1bypbdmTPltB5nK-vR_xXp3Du2VJtEztO6tqGN4kIUy7XsS3XD8_eiJWxKIO--Nk5iP6v7G8hIaJnw_QwwgQkPr79-9sWRtcBJy2IJzUj_57kMf9n3kYI5LwcEzkHwudGpZi2FvM?purpose=inline)

[itsfoss.com](https://itsfoss.com/git-with-obsidian/?utm_source=chatgpt.com)

## **Step 2. Create a GitHub repository**

1. Open [GitHub – Create repository](https://github.com/new?utm_source=chatgpt.com).
    
2. Repository name: `my-obsidian-vault`.
    
3. Select **Private**.
    
4. Create the repository.
    

Keep it empty initially (don't add README or license).

## **Step 3. Connect your local vault**

On Ubuntu, open the terminal inside your Obsidian vault directory.

First, check Git:

```
git --version
```

If Git is missing:

```
sudo apt install git
```

Initialize and connect your repository:

```
git init
git branch -M main

git remote add origin git@github.com:YOUR_USERNAME/my-obsidian-vault.git

git add .
git commit -m "Initial Obsidian vault"
git push -u origin main
```

**Authentication:** Configure GitHub SSH authentication before pushing. See [GitHub SSH setup guide](https://docs.github.com/en/authentication/connecting-to-github-with-ssh?utm_source=chatgpt.com).

## **Step 4. Configure Obsidian Git**

Open:

**Settings → Community plugins → Obsidian Git**

Recommended initial configuration:

|Setting|Value|
|---|---|
|Vault backup interval|10 minutes|
|Pull on startup|Enabled|
|Auto push|Enabled|
|Auto commit|Enabled|
|Commit message|`Vault backup: {{date}}`|

[# ObsidianのメモをGitで自動同期する：Mac/Windows対応の無料バックアップ環境構築](https://images.openai.com/static-rsc-4/mJ4FkbINeG7UJKc5yG6My1DVpQLq-qFNQ9Dqmg3zCkD0OrEj86wWQTgrj_ywPtZ61z9k3QYuFdl6kkYJj4HmbrYfpeBo-frQp4moFg3z_52B6B2CLsT0fwaQNHxANvHH99dQQdwdXm6r_2WF7J5wrxJ3RnosEobInfVTD5BaW8o?purpose=inline)

[zenn.dev](https://zenn.dev/harieshokunin/articles/5a827bee5d2355?utm_source=chatgpt.com)

## **Step 5. Verify synchronization**

1. Create a new note in Obsidian.
    
2. Wait for the backup interval or run the Git backup command.
    
3. Open your GitHub repository.
    
4. Verify that your Markdown file appears.
    

## **Important architecture considerations**

Important

**Git is not real-time synchronization.**

- Git tracks changes through commits.
    
- Push uploads commits to GitHub.
    
- Pull downloads remote commits.
    
- Conflicts can occur when multiple devices edit the same note.
    

Also, keep passwords, API keys, tokens and other secrets out of your vault repository.

## **My recommendation**

For your Central Brain architecture, use:

- **Obsidian:** Knowledge management and Markdown notes.
    
- **GitHub Private Repository:** Version history and remote backup.
    
- **Obsidian Git:** Automated Git operations.
    

This gives you version-controlled documentation without needing a paid Obsidian Sync subscription.

**One important question:** Are you planning to access the same Obsidian vault from multiple devices (Linux laptop + another computer), or do you only need GitHub backup from your current Linux machine?