import { WebScreen } from "./WebScreen";
export const LiveRoomTab = ({ projectId }: { projectId: string }) => <WebScreen path={`/remote-ensemble/${projectId}?tab=live`} />;
