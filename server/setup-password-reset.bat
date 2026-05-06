@echo off
REM Password Reset System - Quick Setup Script (Windows)
REM This script helps you set up the password reset system quickly

setlocal enabledelayedexpansion

echo.
echo ╔═══════════════════════════════════════════════════════════════╗
echo ║     Password Reset System - Setup Script (Windows)            ║
echo ║     Inventory Management System                              ║
echo ╚═══════════════════════════════════════════════════════════════╝
echo.

REM Check if we're in the right directory
if not exist "package.json" (
    echo ❌ Error: package.json not found
    echo Please run this script from the server directory
    pause
    exit /b 1
)

echo ✅ Found server directory
echo.

REM Check for .env file
if not exist ".env" (
    echo 📝 Creating .env file from .env.example...
    if exist "..\\.env.example" (
        copy "..\\.env.example" ".env" >nul
        echo ✅ .env file created
    ) else (
        echo ⚠️  Warning: .env.example not found
        echo Please configure .env manually
    )
) else (
    echo ✅ .env file already exists
)

echo.
echo ═══════════════════════════════════════════════════════════════
echo 📧 Email Configuration Setup
echo ═══════════════════════════════════════════════════════════════
echo.

findstr /M "SMTP_HOST=" .env >nul
if !errorlevel! equ 0 (
    echo ✅ Email configuration detected in .env
) else (
    findstr /M "GOOGLE_OAUTH_CLIENT_ID=" .env >nul
    if !errorlevel! equ 0 (
        echo ✅ Email configuration detected in .env
    ) else (
        echo ⚠️  Email not configured. You have 3 options:
        echo.
        echo Option 1: Gmail OAuth2 (Recommended for Production^)
        echo   - Set GOOGLE_OAUTH_CLIENT_ID
        echo   - Set GOOGLE_OAUTH_CLIENT_SECRET
        echo   - Set GOOGLE_OAUTH_REFRESH_TOKEN
        echo   - Set GOOGLE_OAUTH_USER
        echo.
        echo Option 2: Gmail with App Password
        echo   - Set SMTP_HOST=smtp.gmail.com
        echo   - Set SMTP_PORT=465
        echo   - Set SMTP_USER=your-email@gmail.com
        echo   - Set SMTP_PASS=your-app-specific-password
        echo.
        echo Option 3: Custom SMTP
        echo   - Set SMTP_HOST=your-smtp-host
        echo   - Set SMTP_PORT=your-port
        echo   - Set SMTP_USER=your-username
        echo   - Set SMTP_PASS=your-password
        echo.
        echo For development (testing without real email^):
        echo   - Leave email settings empty
        echo   - System will use Ethereal test accounts automatically
        echo.
    )
)

echo.
echo ═══════════════════════════════════════════════════════════════
echo 💾 Database Verification
echo ═══════════════════════════════════════════════════════════════
echo.

findstr /M "MONGODB_URI=" .env >nul
if !errorlevel! equ 0 (
    for /f "tokens=2 delims==" %%a in ('findstr "MONGODB_URI=" .env') do (
        echo ✅ MongoDB URI configured: %%a
    )
) else (
    echo ⚠️  MongoDB URI not configured
    echo Please add MONGODB_URI to .env
)

echo.
echo ═══════════════════════════════════════════════════════════════
echo 📦 Dependencies Check
echo ═══════════════════════════════════════════════════════════════
echo.

if exist "node_modules" (
    echo ✅ Dependencies already installed
) else (
    echo 📥 Installing dependencies...
    call npm install
    echo ✅ Dependencies installed
)

echo.
echo ═══════════════════════════════════════════════════════════════
echo ✨ Setup Complete!
echo ═══════════════════════════════════════════════════════════════
echo.
echo Next steps:
echo.
echo 1. Edit .env file to configure email settings (if needed^):
echo    Open .env in your text editor
echo.
echo 2. Start the server:
echo    npm run dev
echo.
echo 3. Test the password reset system:
echo    See TESTING_PASSWORD_RESET.md for comprehensive testing guide
echo.
echo 4. Frontend Integration:
echo    See PASSWORD_RESET_IMPLEMENTATION.md for frontend setup
echo.
echo 📚 Documentation:
echo    - PASSWORD_RESET_IMPLEMENTATION.md - Complete implementation guide
echo    - TESTING_PASSWORD_RESET.md - Testing and debugging guide
echo    - EMAIL_TEMPLATE_PREVIEW.html - Email template preview
echo.
echo 🚀 Ready to go!
echo.
pause
