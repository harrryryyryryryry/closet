# PhysicalLocationEditor Component

## Overview
The `PhysicalLocationEditor` is a React component for managing physical inventory locations in the closet management system. It allows users to assign Zone-Shelf-Bin locations to selected items with autocomplete support from recent locations.

## File Location
```
src/components/inventory/PhysicalLocationEditor.tsx
```

## Features

### 1. Location Assignment
- **Zone** (required): Uppercase text input (e.g., "A", "B", "C")
- **Shelf** (required): Text input (e.g., "1", "2", "3")
- **Bin** (optional): Text input (e.g., "A", "B", "C")

### 2. Current Location Display
- Shows current location for selected items
- If all items have the same location: displays "A-1-B"
- If items have different locations: displays "Mixed"
- If no location is set: displays "No location set"
- Shows selected item count

### 3. Recent Locations Autocomplete
- Stores last 10 used locations in localStorage
- Dropdown appears when focusing any input field
- Filters suggestions based on current input
- Click to auto-fill all fields
- Persists across sessions

### 4. Validation
- Zone and Shelf are required
- Displays error toast if validation fails
- Button disabled when validation fails or no items selected

### 5. Bulk Updates
- Updates all selected items at once
- Shows loading state during update
- Success toast with item count
- Clears form after successful update

## Usage

### Basic Integration

```typescript
import { PhysicalLocationEditor } from '../components/inventory';

function InventoryPage() {
  return (
    <div className="container">
      <PhysicalLocationEditor className="mb-4" />
      {/* Other components */}
    </div>
  );
}
```

### In a Sidebar

```typescript
function InventorySidebar() {
  return (
    <aside className="w-80 p-4">
      <PhysicalLocationEditor />
    </aside>
  );
}
```

### In a Modal

```typescript
function LocationModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="modal">
      <PhysicalLocationEditor />
      <button onClick={onClose}>Close</button>
    </div>
  );
}
```

## State Management

The component integrates with Zustand stores:

### useInventoryScanStore
- `selectedRows`: Set of selected item IDs
- `bulkUpdateLocation`: Function to update locations
- `isProcessing`: Loading state

### useItemStore
- `items`: Array of all items
- Used to get current locations for display

## Data Flow

```
User Input → Validation → bulkUpdateLocation() → Firebase → Toast Notification
                                    ↓
                            Save to localStorage
                            (Recent Locations)
```

## Location Format

Locations are stored as:
```typescript
interface PhysicalLocation {
  zone: string;      // e.g., "A", "B", "C"
  shelf: string;     // e.g., "1", "2", "3"
  bin?: string;      // Optional, e.g., "A", "B"
}
```

Display format: `Zone-Shelf-Bin` (e.g., "A-1-B", "C-3")

## localStorage Schema

Recent locations are stored as:
```typescript
// Key: "recentPhysicalLocations"
// Value: PhysicalLocation[] (max 10 items)
[
  { zone: "A", shelf: "1", bin: "B" },
  { zone: "C", shelf: "3", bin: "" },
  // ... up to 10 locations
]
```

## Styling

The component uses:
- Dark theme (bg-gray-800, border-gray-700)
- Blue accent color for primary actions
- Consistent spacing with other modals/forms
- Responsive design
- Hover states and transitions

## UI States

### Normal State
- All inputs enabled
- Button enabled when validation passes

### Processing State
- Button shows loading spinner
- Button text: "Updating..."
- Button disabled

### No Selection State
- Shows "No items selected"
- Button disabled
- Validation message in toast

### Autocomplete Active
- Dropdown visible below inputs
- Click outside to close
- Filters based on current input

## Error Handling

1. **Validation Errors**
   - Missing Zone: Toast error "Zone is required"
   - Missing Shelf: Toast error "Shelf is required"
   - No selection: Toast error "No items selected"

2. **Update Errors**
   - Console log error details
   - Toast error "Failed to update location"
   - Form remains populated for retry

## Accessibility

- Labels with required indicators (*)
- Placeholder text for guidance
- Focus states on inputs
- Loading indicators
- Error messages via toast

## Performance

- Uses refs for autocomplete dropdown
- Event listener cleanup on unmount
- Debounced filtering (implicit via state)
- Minimal re-renders

## Testing Checklist

- [ ] Select items and assign location
- [ ] Verify Zone is uppercased automatically
- [ ] Test required field validation
- [ ] Test optional Bin field
- [ ] Verify recent locations are saved
- [ ] Click recent location to auto-fill
- [ ] Test with single item selected
- [ ] Test with multiple items (same location)
- [ ] Test with multiple items (different locations)
- [ ] Test click outside autocomplete
- [ ] Test form clearing after success
- [ ] Test error handling
- [ ] Verify Firebase update
- [ ] Check localStorage persistence

## Integration Points

### Firebase
Location updates are written to Firestore:
```typescript
// Item document update
{
  physicalLocation: {
    zone: "A",
    shelf: "1",
    bin: "B"
  },
  updatedAt: Timestamp
}
```

### Activity Log
Updates are logged via `bulkUpdateLocation` in `useInventoryScanStore`

## Future Enhancements

Potential improvements:
1. Barcode scanner integration for quick location entry
2. Location validation against defined warehouse zones
3. Visual warehouse map for location selection
4. Bulk location templates (e.g., "All Zone A")
5. Export/import location mappings
6. Location history for individual items
7. Statistics on location usage

## Related Files

- `src/types/item.ts` - PhysicalLocation interface
- `src/store/useInventoryScanStore.ts` - bulkUpdateLocation function
- `src/store/useItemStore.ts` - Item management
- `src/components/inventory/InventorySpreadsheet.tsx` - Main spreadsheet view
- `firestore.rules` - Security rules for location updates

## Support

For issues or questions, refer to:
- Linear issue: GGG-40
- Component source: `src/components/inventory/PhysicalLocationEditor.tsx`
- Store documentation: `src/store/useInventoryScanStore.ts`
