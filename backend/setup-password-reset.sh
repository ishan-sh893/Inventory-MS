#!/bin/bash

# Password Reset System - Quick Setup Script
# This script helps you set up the password reset system quickly

set -e

echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║     Password Reset System - Setup Script                     ║"
echo "║     Inventory Management System                              ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found"
    echo "Please run this script from the server directory"
    exit 1
fi

echo "✅ Found server directory"
echo ""

# Check for .env file
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file from .env.example..."
    if [ -f ".env.example" ]; then
        cp ../.env.example .env
        echo "✅ .env file created"
    else
        echo "⚠️  Warning: .env.example not found"
        echo "Please configure .env manually"
    fi
else
    echo "✅ .env file already exists"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "📧 Email Configuration Setup"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check if email is configured
if grep -q "SMTP_HOST=" .env || grep -q "GOOGLE_OAUTH_CLIENT_ID=" .env; then
    echo "✅ Email configuration detected in .env"
else
    echo "⚠️  Email not configured. You have 3 options:"
    echo ""
    echo "Option 1: Gmail OAuth2 (Recommended for Production)"
    echo "  - Set GOOGLE_OAUTH_CLIENT_ID"
    echo "  - Set GOOGLE_OAUTH_CLIENT_SECRET"
    echo "  - Set GOOGLE_OAUTH_REFRESH_TOKEN"
    echo "  - Set GOOGLE_OAUTH_USER"
    echo ""
    echo "Option 2: Gmail with App Password"
    echo "  - Set SMTP_HOST=smtp.gmail.com"
    echo "  - Set SMTP_PORT=465"
    echo "  - Set SMTP_USER=your-email@gmail.com"
    echo "  - Set SMTP_PASS=your-app-specific-password"
    echo ""
    echo "Option 3: Custom SMTP"
    echo "  - Set SMTP_HOST=your-smtp-host"
    echo "  - Set SMTP_PORT=your-port"
    echo "  - Set SMTP_USER=your-username"
    echo "  - Set SMTP_PASS=your-password"
    echo ""
    echo "For development (testing without real email):"
    echo "  - Leave email settings empty"
    echo "  - System will use Ethereal test accounts automatically"
    echo ""
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "💾 Database Verification"
echo "═══════════════════════════════════════════════════════════════"
echo ""

if grep -q "MONGODB_URI=" .env; then
    MONGO_URI=$(grep "MONGODB_URI=" .env | cut -d'=' -f2)
    echo "✅ MongoDB URI configured: $MONGO_URI"
else
    echo "⚠️  MongoDB URI not configured"
    echo "Please add MONGODB_URI to .env"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "📦 Dependencies Check"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check if node_modules exists
if [ -d "node_modules" ]; then
    echo "✅ Dependencies already installed"
else
    echo "📥 Installing dependencies..."
    npm install
    echo "✅ Dependencies installed"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "✨ Setup Complete!"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo ""
echo "1. Edit .env file to configure email settings (if needed):"
echo "   nano .env"
echo ""
echo "2. Start the server:"
echo "   npm run dev"
echo ""
echo "3. Test the password reset system:"
echo "   See TESTING_PASSWORD_RESET.md for comprehensive testing guide"
echo ""
echo "4. Frontend Integration:"
echo "   See PASSWORD_RESET_IMPLEMENTATION.md for frontend setup"
echo ""
echo "📚 Documentation:"
echo "   - PASSWORD_RESET_IMPLEMENTATION.md - Complete implementation guide"
echo "   - TESTING_PASSWORD_RESET.md - Testing and debugging guide"
echo "   - EMAIL_TEMPLATE_PREVIEW.html - Email template preview"
echo ""
echo "🚀 Ready to go!"
echo ""
