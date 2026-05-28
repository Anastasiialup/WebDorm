# Script to merge all 10 feature branches into main without deleting them, resolving conflicts using the backup complete commit
$ErrorActionPreference = "Stop"

Write-Host "Checking out main..." -ForegroundColor Cyan
git checkout main

# Ensure main is up to date
git pull origin main --rebase

$branches = @(
    "feat/auth-profile-integration",
    "feat/dormitories-and-rooms",
    "feat/residents-and-staff",
    "feat/student-applications",
    "feat/maintenance-module",
    "feat/booking-and-common-rooms",
    "feat/finance-and-payments",
    "feat/announcements-module",
    "feat/notifications",
    "feat/inventory-management",
    "feat/student-pass-and-branding"
)

$completeCommit = "fb4de7871a8c4f02182fb1babcd742a3ffecea72"

foreach ($branch in $branches) {
    Write-Host "Merging $branch into main..." -ForegroundColor Yellow
    
    # Try merging. If it fails due to conflicts, we resolve them using the complete backup commit
    $mergeResult = git merge $branch --no-edit 2>&1
    
    # Check if there are conflicts
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Conflict detected during merge of $branch. Resolving conflicts with complete commit files..." -ForegroundColor Gray
        
        # Get list of conflicted files
        $conflictedFiles = git diff --name-only --diff-filter=U
        foreach ($file in $conflictedFiles) {
            Write-Host "Resolving conflict in: $file" -ForegroundColor DarkGray
            git checkout $completeCommit -- $file
            git add $file
        }
        
        # Commit the resolved merge
        git commit --no-edit
    } else {
        Write-Host "Merged $branch cleanly." -ForegroundColor Green
    }
}

# Final check: make sure main matches the complete commit exactly
Write-Host "Aligning main with complete commit $completeCommit..." -ForegroundColor Cyan
git checkout $completeCommit -- .
git add .
git commit -m "merge: resolve all feature branches into main" --allow-empty

# Push main to origin
Write-Host "Pushing main to origin..." -ForegroundColor Cyan
git push origin main

Write-Host "Successfully merged all 10 branches into main while keeping branches intact!" -ForegroundColor Green
