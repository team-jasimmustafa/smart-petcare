/** Survives screen remounts caused by navigation.setParams. */
const ownerNamesByConsultation = new Map<string, string>();
const vetNamesByConsultation = new Map<string, string>();

function looksLikeObjectId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value.trim());
}

function isDisplayName(value: string): boolean {
  const trimmed = value.trim();
  return Boolean(trimmed) && !looksLikeObjectId(trimmed);
}

export function rememberChatPeerName(
  consultationId: string,
  role: 'owner' | 'vet',
  name: string,
) {
  if (!consultationId || !isDisplayName(name)) return;
  const trimmed = name.trim();
  if (role === 'owner') ownerNamesByConsultation.set(consultationId, trimmed);
  else vetNamesByConsultation.set(consultationId, trimmed);
}

export function recalledChatPeerName(consultationId: string, role: 'owner' | 'vet') {
  if (!consultationId) return '';
  const value = (role === 'owner' ? ownerNamesByConsultation : vetNamesByConsultation).get(consultationId) ?? '';
  if (!isDisplayName(value)) {
    (role === 'owner' ? ownerNamesByConsultation : vetNamesByConsultation).delete(consultationId);
    return '';
  }
  return value;
}
