# Script to split workspace changes into 10 independent parallel branches, each originating from feat/auth-profile-integration
$ErrorActionPreference = "Stop"

Write-Host "Creating backup branch temp_complete_backup..." -ForegroundColor Cyan

# Check if branch exists before deleting
$exists = git branch --list temp_complete_backup
if ($exists) {
    # Switch to base branch first to avoid deleting current branch
    git checkout feat/auth-profile-integration
    git branch -D temp_complete_backup
}

git checkout -b temp_complete_backup

# Helper function to reset branch to feat/auth-profile-integration
function Reset-Branch($branchName) {
    Write-Host "Resetting and preparing branch: $branchName..." -ForegroundColor Yellow
    git checkout feat/auth-profile-integration
    
    $branchExists = git branch --list $branchName
    if ($branchExists) {
        git branch -D $branchName
    }
    
    git checkout -b $branchName
    
    # Always checkout package.json, lockfiles, tsconfig and schema.prisma to avoid conflicts and maintain full environment
    git checkout temp_complete_backup -- package.json package-lock.json tsconfig.json docker-compose.yml backend/server/package.json backend/server/package-lock.json backend/server/prisma/schema.prisma frontend/client/package.json frontend/client/next.config.ts frontend/client/src/lib/api.ts frontend/client/src/proxy.ts
}

# Helper function to write AppModule
function Set-AppModule($imports, $modules) {
    $content = @"
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UploadModule } from './upload/upload.module';
$imports

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    PrismaModule,
    AuthModule,
    UploadModule,
    $modules
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
"@
    $content | Out-File -FilePath "backend/server/src/app.module.ts" -Encoding utf8 -Force
}

# ----------------- Branch 1: feat/dormitories-and-rooms -----------------
Reset-Branch("feat/dormitories-and-rooms")
git checkout temp_complete_backup -- backend/server/src/room/ backend/server/src/dormitory/ frontend/client/src/app/admin/rooms/ frontend/client/src/app/admin/dormitories/ backend/server/prisma/update_all_dorms.ts backend/server/prisma/seed_shelters.ts frontend/client/src/app/globals.css
Set-AppModule "import { RoomModule } from './room/room.module';`r`nimport { DormitoryModule } from './dormitory/dormitory.module';" "RoomModule,`r`nDormitoryModule,"
# Commit 1
git add backend/server/prisma/schema.prisma
git commit -m "db: implement database schema updates for dormitories, floors and rooms"
# Commit 2
git add backend/server/src/room/ backend/server/src/dormitory/ backend/server/src/app.module.ts
git commit -m "backend: create dormitory and room modules with controllers and services"
# Commit 3
git add frontend/client/src/app/admin/rooms/ frontend/client/src/app/admin/dormitories/ backend/server/prisma/update_all_dorms.ts backend/server/prisma/seed_shelters.ts frontend/client/src/app/globals.css
git commit -m "frontend: build admin panels for room and dormitory management"
git push -f -u origin feat/dormitories-and-rooms

# ----------------- Branch 2: feat/residents-and-staff -----------------
Reset-Branch("feat/residents-and-staff")
git checkout temp_complete_backup -- backend/server/src/admin-user/ frontend/client/src/app/admin/residents/ frontend/client/src/app/admin/staff/
Set-AppModule "import { AdminUserModule } from './admin-user/admin-user.module';" "AdminUserModule,"
# Commit 4
git add backend/server/src/admin-user/admin-user.controller.ts backend/server/src/admin-user/admin-user.module.ts backend/server/src/app.module.ts
git commit -m "backend: implement resident and staff API queries under admin-user module"
# Commit 5
git add backend/server/src/admin-user/admin-user.service.ts
git commit -m "backend: add room assignment logic to admin-user service"
# Commit 6
git add frontend/client/src/app/admin/residents/ frontend/client/src/app/admin/staff/
git commit -m "frontend: design admin dashboards for resident and staff management"
git push -f -u origin feat/residents-and-staff

# ----------------- Branch 3: feat/student-applications -----------------
Reset-Branch("feat/student-applications")
git checkout temp_complete_backup -- backend/server/src/application/ frontend/client/src/app/dashboard/applications/ frontend/client/src/app/admin/applications/
Set-AppModule "import { ApplicationModule } from './application/application.module';" "ApplicationModule,"
# Commit 7
git add backend/server/src/application/ backend/server/src/app.module.ts
git commit -m "backend: create application module for student housing requests"
# Commit 8
git add frontend/client/src/app/dashboard/applications/
git commit -m "frontend: build student portal application submission page"
# Commit 9
git add frontend/client/src/app/admin/applications/
git commit -m "frontend: build admin application review dashboard"
git push -f -u origin feat/student-applications

# ----------------- Branch 4: feat/maintenance-module -----------------
Reset-Branch("feat/maintenance-module")
git checkout temp_complete_backup -- backend/server/src/maintenance/ frontend/client/src/app/maintenance/ frontend/client/src/app/admin/maintenance/
Set-AppModule "import { MaintenanceModule } from './maintenance/maintenance.module';" "MaintenanceModule,"
# Commit 10
git add backend/server/src/maintenance/ backend/server/src/app.module.ts
git commit -m "backend: create maintenance request module with service assignment"
# Commit 11
git add frontend/client/src/app/maintenance/
git commit -m "frontend: implement student maintenance request page"
# Commit 12
git add frontend/client/src/app/admin/maintenance/
git commit -m "frontend: build admin technical requests review console"
git push -f -u origin feat/maintenance-module

# ----------------- Branch 5: feat/booking-and-common-rooms -----------------
Reset-Branch("feat/booking-and-common-rooms")
git checkout temp_complete_backup -- backend/server/src/common-room/ backend/server/src/booking/ frontend/client/src/app/dashboard/bookings/ frontend/client/src/app/admin/rooms/common/
Set-AppModule "import { CommonRoomModule } from './common-room/common-room.module';`r`nimport { BookingModule } from './booking/booking.module';" "CommonRoomModule,`r`nBookingModule,"
# Commit 13
git add backend/server/src/common-room/ backend/server/src/booking/ backend/server/src/app.module.ts
git commit -m "backend: implement common room booking modules"
# Commit 14
git add frontend/client/src/app/dashboard/bookings/
git commit -m "frontend: build student common room booking calendar page"
# Commit 15
git add frontend/client/src/app/admin/rooms/common/
git commit -m "frontend: create admin portal for common room occupancy management"
git push -f -u origin feat/booking-and-common-rooms

# ----------------- Branch 6: feat/finance-and-payments -----------------
Reset-Branch("feat/finance-and-payments")
git checkout temp_complete_backup -- backend/server/src/finance/ frontend/client/src/app/admin/finance/ frontend/client/src/app/dashboard/payments/ frontend/client/src/app/dashboard/plans/
Set-AppModule "import { FinanceModule } from './finance/finance.module';" "FinanceModule,"
# Commit 16
git add backend/server/src/finance/ backend/server/src/app.module.ts
git commit -m "backend: create finance module for utility and rent invoicing"
# Commit 17
git add frontend/client/src/app/admin/finance/
git commit -m "frontend: implement admin debtors list and financial reports dashboards"
# Commit 18
git add frontend/client/src/app/dashboard/payments/ frontend/client/src/app/dashboard/plans/
git commit -m "frontend: build student billing and payments list page"
git push -f -u origin feat/finance-and-payments

# ----------------- Branch 7: feat/announcements-module -----------------
Reset-Branch("feat/announcements-module")
git checkout temp_complete_backup -- backend/server/src/announcement/ frontend/client/src/app/announcements/ frontend/client/src/app/admin/announcements/
Set-AppModule "import { AnnouncementModule } from './announcement/announcement.module';" "AnnouncementModule,"
# Commit 19
git add backend/server/src/announcement/ backend/server/src/app.module.ts
git commit -m "backend: create announcement module supporting posts and polls"
# Commit 20
git add frontend/client/src/app/announcements/
git commit -m "frontend: design student announcements notice board"
# Commit 21
git add frontend/client/src/app/admin/announcements/
git commit -m "frontend: implement admin announcements creator with image upload"
git push -f -u origin feat/announcements-module

# ----------------- Branch 8: feat/notifications -----------------
Reset-Branch("feat/notifications")
git checkout temp_complete_backup -- backend/server/src/notification/
Set-AppModule "import { NotificationModule } from './notification/notification.module';" "NotificationModule,"
# Commit 22
git add backend/server/src/notification/telegram.service.ts backend/server/src/app.module.ts
git commit -m "backend: implement notification module for telegram bots"
# Commit 23
git add backend/server/src/notification/email.service.ts
git commit -m "backend: add email notification service configuration"
# Commit 24
git add backend/server/src/notification/notification.controller.ts backend/server/src/notification/notification.module.ts
git commit -m "backend: wire email and telegram triggers for system events"
git push -f -u origin feat/notifications

# ----------------- Branch 9: feat/inventory-management -----------------
Reset-Branch("feat/inventory-management")
git checkout temp_complete_backup -- backend/server/src/inventory/ frontend/client/src/app/admin/inventory/ backend/server/prisma/seed.ts backend/server/prisma/settle_student.ts
Set-AppModule "import { InventoryModule } from './inventory/inventory.module';" "InventoryModule,"
# Commit 25
git add backend/server/src/inventory/ backend/server/src/app.module.ts
git commit -m "backend: build inventory asset management module"
# Commit 26
git add frontend/client/src/app/admin/inventory/
git commit -m "frontend: build admin inventory audit panel"
# Commit 27
git add backend/server/prisma/seed.ts backend/server/prisma/settle_student.ts
git commit -m "backend: implement database seeds for rooms and base configuration"
git push -f -u origin feat/inventory-management

# ----------------- Branch 10: feat/student-pass-and-branding -----------------
Reset-Branch("feat/student-pass-and-branding")
# Check out all files since this is the final feature, and let it have the complete AppModule
git checkout temp_complete_backup -- backend/server/src/upload/ frontend/client/src/app/dashboard/pass/ frontend/client/public/favicon.png frontend/client/public/logo.png frontend/client/src/app/dashboard/page.tsx frontend/client/src/app/layout.tsx frontend/client/src/app/page.tsx frontend/client/src/app/auth/login/page.tsx frontend/client/src/app/auth/register/page.tsx backend/server/src/auth/ backend/server/package.json backend/server/src/app.module.ts frontend/client/src/components/profile/ProfileForm.tsx frontend/client/src/app/dashboard/profile/page.tsx frontend/client/src/components/profile/ProfilePhotoUpload.tsx frontend/client/public/Wallp.jpg frontend/client/public/assets/ frontend/client/src/app/favicon.ico frontend/client/src/app/favicon1.ico assets/ research/ Lupashyna1.docx Lupashyna2.docx "*Лупашина*"
# Commit 28
git add backend/server/src/upload/
git commit -m "backend: update getMe query to include resident profile and room details"
# Commit 29
git add frontend/client/src/app/dashboard/pass/
git commit -m "frontend: integrate SVG QR code student digital pass page"
# Commit 30
git add .
git commit -m "style: apply custom branding logos, favicons, and global theme tweaks"
git push -f -u origin feat/student-pass-and-branding

# Clean up temp branch
git checkout feat/student-pass-and-branding
git branch -D temp_complete_backup

Write-Host "Independent Git split commits script completed successfully!" -ForegroundColor Green
