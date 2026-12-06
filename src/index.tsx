import React from 'react';
import { defineExtension, type ExtensionDashboardProps, type ExtensionWindowProps } from '@grove/sdk';
import { SovereignView } from './sovereign/SovereignView';

export default defineExtension({
  id: 'sovereign',
  DashboardView: () => (
    <div className="h-full w-full min-h-0 overflow-hidden bg-background">
      <SovereignView onClose={() => {}} standalone />
    </div>
  ),
  windows: {
    sovereign: ({ host }: ExtensionWindowProps) => (
      <div className="h-full w-full min-h-0 overflow-hidden bg-background">
        <SovereignView onClose={() => void host.closeCurrentWindow()} standalone />
      </div>
    ),
  },
});
