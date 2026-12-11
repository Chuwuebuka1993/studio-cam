export async function refreshMeetingAudioAfterAccompanimentStop(meeting) {
  if (!meeting || typeof meeting.refreshAudioTrack !== "function") return false;
  await meeting.refreshAudioTrack();
  return true;
}
