/**
 * INTEGRATION EXAMPLE: PhysicalLocationEditor
 *
 * This file demonstrates how to integrate the PhysicalLocationEditor
 * into your inventory management page.
 */

import React from 'react';
import { PhysicalLocationEditor } from './components/inventory';
import { InventorySpreadsheet } from './components/inventory';
import { useInventoryScanStore } from './store/useInventoryScanStore';

// ============================================================================
// EXAMPLE 1: Simple Sidebar Integration
// ============================================================================

export function InventoryPageWithSidebar() {
  return (
    <div className="flex h-screen bg-gray-900">
      {/* Main Content */}
      <div className="flex-1 overflow-auto p-6">
        <h1 className="text-2xl font-bold text-white mb-6">Inventory Management</h1>
        <InventorySpreadsheet />
      </div>

      {/* Right Sidebar */}
      <aside className="w-80 bg-gray-800 border-l border-gray-700 p-4 overflow-y-auto">
        <div className="space-y-4">
          <PhysicalLocationEditor />
          {/* Other sidebar widgets */}
        </div>
      </aside>
    </div>
  );
}

// ============================================================================
// EXAMPLE 2: Collapsible Panel Integration
// ============================================================================

export function InventoryPageWithPanel() {
  const [isPanelOpen, setIsPanelOpen] = React.useState(true);
  const { selectedRows } = useInventoryScanStore();

  // Auto-open panel when items are selected
  React.useEffect(() => {
    if (selectedRows.size > 0) {
      setIsPanelOpen(true);
    }
  }, [selectedRows.size]);

  return (
    <div className="h-screen bg-gray-900 p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-white">Inventory Management</h1>
      </div>

      {/* Collapsible Location Editor */}
      {isPanelOpen && (
        <div className="mb-4">
          <PhysicalLocationEditor />
          <button
            onClick={() => setIsPanelOpen(false)}
            className="mt-2 text-sm text-gray-400 hover:text-white"
          >
            Hide Location Editor
          </button>
        </div>
      )}

      {!isPanelOpen && selectedRows.size > 0 && (
        <button
          onClick={() => setIsPanelOpen(true)}
          className="mb-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Set Location for {selectedRows.size} Item(s)
        </button>
      )}

      {/* Spreadsheet */}
      <InventorySpreadsheet />
    </div>
  );
}

// ============================================================================
// EXAMPLE 3: Modal Integration
// ============================================================================

export function InventoryPageWithModal() {
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const { selectedRows } = useInventoryScanStore();

  return (
    <div className="h-screen bg-gray-900 p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Inventory Management</h1>

        {/* Quick Action Button */}
        <button
          onClick={() => setIsModalOpen(true)}
          disabled={selectedRows.size === 0}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500"
        >
          Set Location ({selectedRows.size})
        </button>
      </div>

      <InventorySpreadsheet />

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-gray-800 rounded-lg max-w-md w-full">
            <div className="p-4 border-b border-gray-700">
              <h2 className="text-xl font-bold text-white">Set Physical Location</h2>
            </div>
            <div className="p-4">
              <PhysicalLocationEditor />
            </div>
            <div className="p-4 border-t border-gray-700 flex justify-end">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// EXAMPLE 4: Inline Integration (Above Spreadsheet)
// ============================================================================

export function InventoryPageInline() {
  const { selectedRows } = useInventoryScanStore();

  return (
    <div className="h-screen bg-gray-900 p-6">
      <h1 className="text-2xl font-bold text-white mb-6">Inventory Management</h1>

      {/* Show editor when items are selected */}
      {selectedRows.size > 0 && (
        <div className="mb-4">
          <PhysicalLocationEditor />
        </div>
      )}

      <InventorySpreadsheet />
    </div>
  );
}

// ============================================================================
// EXAMPLE 5: Two-Column Layout
// ============================================================================

export function InventoryPageTwoColumn() {
  return (
    <div className="h-screen bg-gray-900 p-6">
      <h1 className="text-2xl font-bold text-white mb-6">Inventory Management</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-120px)]">
        {/* Left Column: Actions */}
        <div className="lg:col-span-1 space-y-4 overflow-y-auto">
          <PhysicalLocationEditor />
          {/* Other bulk actions */}
        </div>

        {/* Right Column: Spreadsheet */}
        <div className="lg:col-span-2 overflow-hidden">
          <InventorySpreadsheet />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// EXAMPLE 6: Tab-Based Integration
// ============================================================================

export function InventoryPageWithTabs() {
  const [activeTab, setActiveTab] = React.useState<'spreadsheet' | 'locations'>('spreadsheet');

  return (
    <div className="h-screen bg-gray-900 p-6">
      <h1 className="text-2xl font-bold text-white mb-6">Inventory Management</h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-700">
        <button
          onClick={() => setActiveTab('spreadsheet')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'spreadsheet'
              ? 'text-blue-400 border-b-2 border-blue-400'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Spreadsheet
        </button>
        <button
          onClick={() => setActiveTab('locations')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'locations'
              ? 'text-blue-400 border-b-2 border-blue-400'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Set Locations
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'spreadsheet' && <InventorySpreadsheet />}
      {activeTab === 'locations' && (
        <div className="max-w-xl">
          <PhysicalLocationEditor />
          <div className="mt-6">
            <p className="text-sm text-gray-400">
              Select items in the spreadsheet tab, then return here to set their location.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// EXAMPLE 7: Floating Action Button (FAB) Integration
// ============================================================================

export function InventoryPageWithFAB() {
  const [showEditor, setShowEditor] = React.useState(false);
  const { selectedRows } = useInventoryScanStore();

  return (
    <div className="h-screen bg-gray-900 p-6">
      <h1 className="text-2xl font-bold text-white mb-6">Inventory Management</h1>
      <InventorySpreadsheet />

      {/* Floating Action Button */}
      {selectedRows.size > 0 && !showEditor && (
        <button
          onClick={() => setShowEditor(true)}
          className="fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 flex items-center justify-center"
          title="Set Location"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
      )}

      {/* Floating Editor Panel */}
      {showEditor && (
        <div className="fixed bottom-6 right-6 w-96 shadow-2xl">
          <PhysicalLocationEditor />
          <button
            onClick={() => setShowEditor(false)}
            className="mt-2 w-full px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-600"
          >
            Hide
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// QUICK SETUP GUIDE
// ============================================================================

/**
 * QUICK SETUP:
 *
 * 1. Import the component:
 *    import { PhysicalLocationEditor } from './components/inventory';
 *
 * 2. Add to your page:
 *    <PhysicalLocationEditor />
 *
 * 3. Ensure useInventoryScanStore has selectedRows populated
 *    (This happens automatically when using InventorySpreadsheet)
 *
 * 4. That's it! The component handles all state and updates.
 *
 * STYLING:
 * - Add className prop for custom spacing
 * - Fits 320px width (w-80) sidebars
 * - Responsive to container width
 * - Dark theme by default
 *
 * STATE REQUIREMENTS:
 * - Requires useInventoryScanStore (selectedRows, bulkUpdateLocation)
 * - Requires useItemStore (items)
 * - Both stores must be initialized
 *
 * FEATURES WORK OUT OF BOX:
 * - Recent locations autocomplete
 * - Validation
 * - Loading states
 * - Error handling
 * - Toast notifications
 * - localStorage persistence
 */
