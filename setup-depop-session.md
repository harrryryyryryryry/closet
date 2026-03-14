# Depop Session Setup

## One-Time Setup

The automation uses a persistent browser profile so you stay logged in:

1. A Chrome window will open (using `depop-browser-profile`)
2. **Log into Depop** in this window
3. **Close the window**
4. Your login will be saved for future automation runs

## Each Time You Run Automation

The script will:
1. Open the same browser profile (you'll already be logged in)
2. Navigate to Create Listing page
3. Fill out the form with your item data
4. Wait for you to press ENTER
5. Submit the listing

You'll stay logged in between runs - no need to log in again!
