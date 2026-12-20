import { Panel, ToolBody } from '@/design/ui';
import { DownloadsManager } from '@/design/DownloadsManager';
import type { ToolProps } from '@/lib/types';

/** Same manager as in Settings, reachable from search. */
export default function AiModels(_: ToolProps) {
  return (
    <ToolBody>
      <Panel bodyClassName="p-3">
        <DownloadsManager />
      </Panel>
    </ToolBody>
  );
}
