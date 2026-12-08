export class ApiError extends Error {
  code: string; field?: string
  constructor(message: string, code = 'error', field?: string) { super(message); this.code = code; this.field = field }
}

async function call(path: string, init?: RequestInit) {
  let r: Response
  try { r = await fetch(`/api${path}`, init) } catch { throw new ApiError('network', 'network') }
  if (!r.ok) {
    let code = r.status >= 502 && r.status <= 504 ? 'network' : 'internal_error', message = 'error', field: string | undefined
    try { const b = await r.json(); if (b?.error) { code = b.error.code; message = b.error.message; field = b.error.field ?? undefined } } catch { /* non-JSON */ }
    throw new ApiError(message, code, field)
  }
  return r
}

export type Grievance = {
  grievance_id: string; status: string; submitted_at: string; name: string; phone_masked: string; phone?: string; village: string | null
  transcript: string; transcript_english: string; category: { key: string; mr: string; en: string }; department: { mr: string; en: string }
  priority: { key: string; mr: string; en: string }; summary_mr: string; summary_en: string; location: string; duration: string
  requested_action: string; analysis_mode: 'ai' | 'manual-review'; has_audio: boolean; analysis_model?: string | null
}

export const transcribe = async (audio: Blob) => {
  const f = new FormData(); f.append('audio', audio, 'grievance.wav')
  return (await call('/transcribe', { method: 'POST', body: f })).json() as Promise<{ transcript: string; seconds: number; confidence: number | null }>
}
export const register = async (b: { name: string; phone: string; village: string; transcript: string; audio: Blob | null; confidence: number | null; consent: boolean }) => {
  const f = new FormData()
  f.append('name', b.name); f.append('phone', b.phone); f.append('village', b.village); f.append('transcript', b.transcript); f.append('consent', String(b.consent))
  if (b.confidence !== null) f.append('confidence', String(b.confidence))
  if (b.audio) f.append('audio', b.audio, 'grievance.wav')
  return (await call('/grievances', { method: 'POST', body: f })).json() as Promise<Grievance>
}
export const officerList = async (key: string) => (await call('/officer/grievances', { headers: { 'X-Officer-Key': key } })).json() as Promise<Grievance[]>
export const officerAudio = async (id: string, key: string) => (await call(`/officer/grievances/${id}/audio`, { headers: { 'X-Officer-Key': key } })).blob()

// Error codes from the API, in both languages.
const ERR: Record<string, [string, string]> = {
  network: ['सेवेशी संपर्क होत नाही. कृपया इंटरनेट तपासा आणि पुन्हा प्रयत्न करा.', 'We cannot reach the service. Check your connection and try again.'],
  not_marathi: ['कृपया मराठीत बोला. ही सेवा फक्त मराठीसाठी आहे.', 'Please speak in Marathi. This service is for Marathi only.'],
  no_speech: ['काहीही ऐकू आले नाही. माइक तपासा आणि पुन्हा रेकॉर्ड करा.', 'Nothing could be heard. Check your microphone and record again.'],
  audio_too_short: ['रेकॉर्डिंग खूप लहान आहे. थोडे सविस्तर सांगा.', 'The recording is too short. Please say a little more.'],
  audio_too_long: ['रेकॉर्डिंग खूप मोठे आहे. ९० सेकंदांपेक्षा कमी ठेवा.', 'The recording is too long. Keep it under 90 seconds.'],
  audio_too_large: ['रेकॉर्डिंग खूप मोठे आहे.', 'The recording is too large.'],
  audio_invalid: ['रेकॉर्डिंग वाचता आले नाही. पुन्हा रेकॉर्ड करा.', 'The recording could not be read. Please record again.'],
  speech_failed: ['आवाज समजून घेण्यात अडचण आली. थोड्या वेळाने पुन्हा प्रयत्न करा.', 'There was a problem understanding the voice. Try again shortly.'],
  service_unavailable: ['सेवा सध्या उपलब्ध नाही.', 'The service is unavailable right now.'],
  invalid_phone: ['१० अंकी वैध मोबाईल क्रमांक टाका.', 'Enter a valid 10-digit mobile number.'],
  invalid_name: ['तुमचे पूर्ण नाव टाका.', 'Enter your full name.'],
  consent_required: ['पुढे जाण्यासाठी संमती आवश्यक आहे.', 'Consent is needed to continue.'],
  text_too_short: ['तक्रार खूप लहान आहे. थोडे सविस्तर लिहा.', 'The grievance is too short. Please add a little more.'],
  not_marathi_text: ['तक्रार मराठीतच हवी. मजकूर मराठीत दुरुस्त करा.', 'The grievance must be in Marathi. Correct the text.'],
  save_failed: ['तक्रार जतन करता आली नाही. पुन्हा प्रयत्न करा.', 'The grievance could not be saved. Please try again.'],
  unauthorized: ['चुकीची अधिकारी किल्ली.', 'Incorrect officer key.'],
  officer_disabled: ['अधिकारी प्रवेश सुरू केलेला नाही.', 'Officer access is not configured.'],
  internal_error: ['काहीतरी चुकले. कृपया पुन्हा प्रयत्न करा.', 'Something went wrong. Please try again.'],
}
export const errorText = (e: unknown, lang: 'mr' | 'en') => {
  const code = e instanceof ApiError ? e.code : 'internal_error'
  return (ERR[code] ?? ERR.internal_error)[lang === 'mr' ? 0 : 1]
}
