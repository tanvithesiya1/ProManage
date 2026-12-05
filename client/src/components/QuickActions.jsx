import React, { useState, useRef, useEffect } from 'react';
import { Plus, Filter, Download, LayoutGrid, List } from 'lucide-react';

const QuickActions = ({ 
  onNewTask, 
  onToggleView, 
  viewMode, 
  onExport, 
  onQuickFilter,
  searchTerm,
  onSearchChange,
  canCreateTask = true
}) => {
  const [showFilters, setShowFilters] = useState(false);
  const filterRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setShowFilters(false);
      }
    };

    if (showFilters) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showFilters]);

  const quickFilters = [
    { label: 'Today', filter: 'today' },
    { label: 'This Week', filter: 'week' },
    { label: 'High Priority', filter: 'high' },
    { label: 'Overdue', filter: 'overdue' }
  ];

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Quick Filters Popup */}
      {showFilters && (
        <div 
          ref={filterRef}
          className="absolute bottom-20 right-0 z-50 max-h-60 w-48 overflow-y-auto rounded-2xl border border-dark-300 bg-dark-100/95 p-3 shadow-2xl shadow-black/30 backdrop-blur scrollbar-thin scrollbar-thumb-dark-400 scrollbar-track-dark-200"
        >
          <h4 className="sticky top-0 mb-2 bg-dark-100/95 pb-1 text-sm font-medium text-dark-700">Quick Filters</h4>
          <div className="space-y-1">
            {quickFilters.map(filter => (
              <button
                key={filter.filter}
                onClick={() => {
                  onQuickFilter(filter.filter);
                  setShowFilters(false);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-sm text-dark-600 transition-colors hover:bg-dark-200 hover:text-dark-800"
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Actions */}
      <div className="flex flex-col space-y-2">
        {/* Search Bar */}
        <div className="relative">
          <input
            type="text"
            placeholder="Quick search..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="input w-64 rounded-full border-dark-300 bg-dark-100/95 text-dark-800 shadow-lg shadow-black/20 backdrop-blur placeholder:text-dark-500 focus:ring-2 focus:ring-primary-500"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="rounded-full border border-dark-300 bg-dark-100/95 p-3 shadow-lg shadow-black/20 transition-all hover:-translate-y-0.5 hover:border-primary-500/40 hover:shadow-xl"
            title="Quick Filters"
          >
            <Filter className="w-5 h-5 text-dark-600" />
          </button>

          <button
            onClick={onToggleView}
            className="rounded-full border border-dark-300 bg-dark-100/95 p-3 shadow-lg shadow-black/20 transition-all hover:-translate-y-0.5 hover:border-primary-500/40 hover:shadow-xl"
            title={`Switch to ${viewMode === 'list' ? 'Kanban' : 'List'} view`}
          >
            {viewMode === 'list' ? 
              <LayoutGrid className="w-5 h-5 text-dark-600" /> : 
              <List className="w-5 h-5 text-dark-600" />
            }
          </button>

          <button
            onClick={onExport}
            className="rounded-full border border-dark-300 bg-dark-100/95 p-3 shadow-lg shadow-black/20 transition-all hover:-translate-y-0.5 hover:border-primary-500/40 hover:shadow-xl"
            title="Export Tasks"
          >
            <Download className="w-5 h-5 text-dark-600" />
          </button>

          {canCreateTask && (
            <button
              onClick={onNewTask}
              className="p-4 bg-primary-500 text-white rounded-full shadow-lg hover:shadow-xl hover:bg-primary-600 transition-all"
              title="New Task"
            >
              <Plus className="w-6 h-6" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuickActions;
