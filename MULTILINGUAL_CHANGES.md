# Multilingual Time Tracker - GitHub Release

## Changes Made

### 1. Translation System
- Created `/data/translations.json` with English, German, and French translations
- All UI elements, labels, buttons, and messages are now translatable
- Language preference is stored in browser's localStorage

### 2. Language Selector
- Added language selector in top-left corner of header (EN/DE/FR buttons)
- Active language is highlighted
- Switching language updates all UI elements dynamically

### 3. Database & Configuration
- Database columns and technical identifiers remain in English
- Categories changed from German to English:
  - "Arbeit" → "Work"
  - "DBA-intern" → "Meeting"
  - "Fortbildung" → "Training"
  - "Urlaub" → "Vacation"
  - "Krank" → "Sick"

### 4. Sample Data
- Created dummy activities in `activities.json`:
  - Work: External Project 1, External Project 2, Internal Project A
  - Meeting: Department JF, Company Meeting
  - Training: Internal Training, External Training
- Database cleared for clean GitHub release

### 5. Files Modified
- `app/static/index.html` - Added language selector, translation keys
- `app/static/script.js` - Translation system, language switching logic
- `app/static/style.css` - Language selector styling, updated category classes
- `app/main.py` - Added `/api/translations` endpoint
- `data/activities.json` - New dummy activities with English categories
- `data/translations.json` - New translation file (EN/DE/FR)
- `data/zeiterfassung.db` - Cleared for release

### 6. Features
- ✅ Three languages: English, German, French
- ✅ Dynamic language switching without page reload
- ✅ Persistent language preference
- ✅ Localized date formatting
- ✅ Translated month names, weekdays, and all UI text
- ✅ Clean database for new users

## Usage

1. Start the application with `docker-compose up -d`
2. Open http://localhost:8000
3. Click EN/DE/FR buttons in top-left to switch languages
4. All UI elements update immediately
5. Language preference is saved in browser

## Technical Details

- Translation keys use `data-i18n` attributes in HTML
- JavaScript `t()` function handles translation lookup
- Fallback to English if translation missing
- Date formatting adapts to selected language locale
- Category colors remain consistent across languages
