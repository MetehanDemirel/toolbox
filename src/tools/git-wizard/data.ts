export interface GitRecipe {
  id: string;
  group: 'start' | 'change' | 'undo' | 'branch' | 'remote' | 'inspect' | 'stash';
  tr: string;
  en: string;
  cmd: string;
  noteTr?: string;
  noteEn?: string;
  danger?: boolean;
}

export const GROUPS: Record<GitRecipe['group'], { tr: string; en: string }> = {
  start: { tr: 'Başlangıç', en: 'Getting started' },
  change: { tr: 'Değişiklikleri kaydet', en: 'Record changes' },
  undo: { tr: 'Geri al', en: 'Undo' },
  branch: { tr: 'Dallar', en: 'Branches' },
  remote: { tr: 'Uzak depo', en: 'Remotes' },
  inspect: { tr: 'İncele', en: 'Inspect' },
  stash: { tr: 'Rafa kaldır', en: 'Stash' },
};

export const RECIPES: GitRecipe[] = [
  { id: 'init', group: 'start', tr: 'Bu klasörde yeni depo başlat', en: 'Start a new repository here', cmd: 'git init -b main' },
  { id: 'clone', group: 'start', tr: 'Bir depoyu indir', en: 'Clone a repository', cmd: 'git clone <url> [klasör]' },
  { id: 'identity', group: 'start', tr: 'Adını ve e-postanı ayarla', en: 'Set your name and email', cmd: 'git config --global user.name "Ad Soyad"\ngit config --global user.email "sen@ornek.com"' },
  { id: 'add-all', group: 'change', tr: 'Tüm değişiklikleri hazırla', en: 'Stage all changes', cmd: 'git add -A' },
  { id: 'add-patch', group: 'change', tr: 'Değişiklikleri parça parça seç', en: 'Stage changes hunk by hunk', cmd: 'git add -p' },
  { id: 'commit', group: 'change', tr: 'Hazırlananları kaydet (commit)', en: 'Commit staged changes', cmd: 'git commit -m "Mesaj"' },
  { id: 'amend', group: 'change', tr: 'Son commit mesajını düzelt', en: 'Fix the last commit message', cmd: 'git commit --amend -m "Yeni mesaj"', noteTr: 'Henüz push edilmediyse güvenli.', noteEn: 'Safe if not pushed yet.' },
  { id: 'amend-file', group: 'change', tr: 'Unuttuğum dosyayı son commit’e ekle', en: 'Add a forgotten file to the last commit', cmd: 'git add <dosya>\ngit commit --amend --no-edit' },
  { id: 'unstage', group: 'undo', tr: 'Bir dosyayı hazırlıktan çıkar', en: 'Unstage a file', cmd: 'git restore --staged <dosya>' },
  { id: 'discard', group: 'undo', tr: 'Bir dosyadaki değişiklikleri at', en: 'Discard changes in a file', cmd: 'git restore <dosya>', danger: true, noteTr: 'Kaydedilmemiş değişiklikler kalıcı olarak gider.', noteEn: 'Uncommitted changes are lost for good.' },
  { id: 'undo-commit-keep', group: 'undo', tr: 'Son commit’i geri al, değişiklikler kalsın', en: 'Undo last commit, keep the changes', cmd: 'git reset --soft HEAD~1' },
  { id: 'undo-commit-drop', group: 'undo', tr: 'Son commit’i tamamen sil', en: 'Delete the last commit entirely', cmd: 'git reset --hard HEAD~1', danger: true, noteTr: 'Değişiklikler silinir. Push edildiyse revert kullan.', noteEn: 'Changes are deleted. If pushed, use revert instead.' },
  { id: 'revert', group: 'undo', tr: 'Paylaşılmış bir commit’i geri al', en: 'Undo a commit that was already pushed', cmd: 'git revert <commit>', noteTr: 'Geçmişi bozmadan ters bir commit oluşturur.', noteEn: 'Creates an inverse commit without rewriting history.' },
  { id: 'reflog', group: 'undo', tr: 'Kaybettiğim commit’i bul', en: 'Find a commit I lost', cmd: 'git reflog\ngit checkout -b kurtarma <hash>' },
  { id: 'clean', group: 'undo', tr: 'İzlenmeyen dosyaları sil', en: 'Delete untracked files', cmd: 'git clean -n   # önce ne silineceğini gör\ngit clean -fd', danger: true },
  { id: 'branch-new', group: 'branch', tr: 'Yeni dal oluştur ve geç', en: 'Create a branch and switch to it', cmd: 'git switch -c <dal>' },
  { id: 'branch-switch', group: 'branch', tr: 'Başka dala geç', en: 'Switch branch', cmd: 'git switch <dal>' },
  { id: 'branch-list', group: 'branch', tr: 'Dalları listele', en: 'List branches', cmd: 'git branch -a' },
  { id: 'merge', group: 'branch', tr: 'Bir dalı mevcut dala birleştir', en: 'Merge a branch into the current one', cmd: 'git merge <dal>' },
  { id: 'rebase', group: 'branch', tr: 'Dalımı main’in üstüne taşı', en: 'Rebase my branch onto main', cmd: 'git fetch origin\ngit rebase origin/main' },
  { id: 'branch-delete', group: 'branch', tr: 'Dalı sil', en: 'Delete a branch', cmd: 'git branch -d <dal>\ngit push origin --delete <dal>' },
  { id: 'rename-branch', group: 'branch', tr: 'Dalı yeniden adlandır', en: 'Rename a branch', cmd: 'git branch -m <eski> <yeni>' },
  { id: 'cherry', group: 'branch', tr: 'Başka daldan tek commit al', en: 'Take a single commit from another branch', cmd: 'git cherry-pick <commit>' },
  { id: 'remote-add', group: 'remote', tr: 'Uzak depo ekle', en: 'Add a remote', cmd: 'git remote add origin <url>' },
  { id: 'push-first', group: 'remote', tr: 'Dalı ilk kez gönder', en: 'Push a branch for the first time', cmd: 'git push -u origin <dal>' },
  { id: 'pull', group: 'remote', tr: 'Güncellemeleri çek (rebase ile)', en: 'Pull updates (with rebase)', cmd: 'git pull --rebase' },
  { id: 'force', group: 'remote', tr: 'Rebase sonrası güvenli zorla gönder', en: 'Safely force-push after a rebase', cmd: 'git push --force-with-lease', danger: true, noteTr: 'Başkasının commit’lerini ezmeyi önler.', noteEn: 'Refuses to overwrite others’ commits.' },
  { id: 'status', group: 'inspect', tr: 'Ne değişti?', en: 'What changed?', cmd: 'git status -sb' },
  { id: 'log', group: 'inspect', tr: 'Geçmişi grafikle gör', en: 'Show history as a graph', cmd: 'git log --oneline --graph --decorate -20' },
  { id: 'diff-staged', group: 'inspect', tr: 'Hazırlananların farkını gör', en: 'Diff of staged changes', cmd: 'git diff --staged' },
  { id: 'blame', group: 'inspect', tr: 'Bu satırı kim değiştirdi?', en: 'Who changed this line?', cmd: 'git blame -L 10,20 <dosya>' },
  { id: 'search-log', group: 'inspect', tr: 'Bir metni geçmişte ara', en: 'Search history for text', cmd: 'git log -S "metin" --oneline' },
  { id: 'stash', group: 'stash', tr: 'Değişiklikleri geçici olarak sakla', en: 'Temporarily shelve changes', cmd: 'git stash push -m "not"' },
  { id: 'stash-pop', group: 'stash', tr: 'Sakladıklarımı geri getir', en: 'Bring shelved changes back', cmd: 'git stash pop' },
  { id: 'stash-list', group: 'stash', tr: 'Saklananları listele', en: 'List stashes', cmd: 'git stash list' },
];

export const GITIGNORE: Record<string, string[]> = {
  Node: ['node_modules/', 'npm-debug.log*', 'yarn-error.log*', 'pnpm-debug.log*', '.npm/', '.env', '.env.*', '!.env.example', 'dist/', 'build/', 'coverage/', '.cache/'],
  'Vite / Next.js': ['dist/', '.next/', 'out/', '.vercel/', '*.local', '.turbo/'],
  Python: ['__pycache__/', '*.py[cod]', '.venv/', 'venv/', 'env/', '.pytest_cache/', '.mypy_cache/', '.ruff_cache/', '*.egg-info/', 'dist/', 'build/', '.ipynb_checkpoints/'],
  Rust: ['target/', '**/*.rs.bk', 'Cargo.lock  # kütüphaneler için'],
  Go: ['bin/', '*.exe', '*.test', '*.out', 'vendor/'],
  Java: ['*.class', '*.jar', 'target/', 'build/', '.gradle/', 'out/'],
  '.NET': ['bin/', 'obj/', '*.user', '*.suo', '.vs/', 'TestResults/'],
  Flutter: ['.dart_tool/', '.flutter-plugins', '.flutter-plugins-dependencies', 'build/', '.packages'],
  Android: ['*.apk', '*.aab', '.gradle/', 'local.properties', 'captures/', '.externalNativeBuild/'],
  Unity: ['[Ll]ibrary/', '[Tt]emp/', '[Oo]bj/', '[Bb]uild/', '[Bb]uilds/', '[Ll]ogs/', '[Uu]serSettings/', '*.csproj', '*.sln'],
  'PHP / Laravel': ['vendor/', '.env', 'storage/*.key', 'public/storage', 'public/hot', '.phpunit.result.cache'],
  'VS Code': ['.vscode/*', '!.vscode/settings.json', '!.vscode/extensions.json'],
  JetBrains: ['.idea/', '*.iml'],
  macOS: ['.DS_Store', '.AppleDouble', '._*'],
  Windows: ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/'],
  Linux: ['*~', '.directory', '.Trash-*'],
};

export function buildGitignore(selected: string[]): string {
  const seen = new Set<string>();
  return selected
    .map((name) => {
      const lines = GITIGNORE[name].filter((l) => !seen.has(l.split('  #')[0]) && seen.add(l.split('  #')[0]));
      return lines.length ? `# ${name}\n${lines.join('\n')}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
}
