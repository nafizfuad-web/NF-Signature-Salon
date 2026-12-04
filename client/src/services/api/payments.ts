// NF Signature Salon — TEST payment API
//
// All endpoints are simulated TEST payments only. No real gateway is called.

import { apiGet, apiPost } from '@/services/api/client'
import type {
  Appointment,
  AppointmentPaymentState,
  AppointmentPaymentStatus,
  PaymentMethodsResponse,
  PaymentMethodId,
  PaymentSimulationOutcome,
  PaymentTransaction,
} from '@/types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function extractData(payload: unknown): unknown {
  const record = asRecord(payload)
  return record.data ?? payload
}

function extractTransaction(payload: unknown): PaymentTransaction {
  const record = asRecord(payload)
  const data = asRecord(record.data ?? payload)
  return (data.transaction ?? data) as PaymentTransaction
}

export async function fetchPaymentMethods(): Promise<PaymentMethodsResponse> {
  const payload = await apiGet<unknown>('/payments/methods')
  return extractData(payload) as PaymentMethodsResponse
}

export async function createPaymentSession(
  appointmentId: string,
  method: PaymentMethodId,
  idempotencyKey?: string
): Promise<{ transaction: PaymentTransaction; idempotentReplay: boolean }> {
  const payload = await apiPost<unknown>(
    `/payments/appointments/${encodeURIComponent(appointmentId)}/sessions`,
    { method, ...(idempotencyKey ? { idempotencyKey } : {}) }
  )
  const record = asRecord(payload)
  return {
    transaction: extractTransaction(payload),
    idempotentReplay: record.idempotentReplay === true,
  }
}

export async function verifyDemoPayment(
  transactionId: string,
  verificationCode: string
): Promise<{ transaction: PaymentTransaction; appointment?: Appointment; idempotentReplay?: boolean }> {
  const payload = await apiPost<unknown>(
    `/payments/transactions/${encodeURIComponent(transactionId)}/verify-demo`,
    { verificationCode }
  )
  const record = asRecord(payload)
  const data = asRecord(record.data ?? payload)
  return {
    transaction: (data.transaction ?? data) as PaymentTransaction,
    appointment: data.appointment as Appointment | undefined,
    idempotentReplay: record.idempotentReplay === true,
  }
}

export async function fetchAppointmentPayment(
  appointmentId: string
): Promise<AppointmentPaymentState> {
  const payload = await apiGet<unknown>(
    `/payments/appointments/${encodeURIComponent(appointmentId)}`
  )
  return extractData(payload) as AppointmentPaymentState
}

export async function fetchMyPaymentTransactions(): Promise<PaymentTransaction[]> {
  const payload = await apiGet<unknown>('/payments/me/transactions')
  const data = extractData(payload)
  if (Array.isArray(data)) return data as PaymentTransaction[]
  const record = asRecord(data)
  return Array.isArray(record.transactions)
    ? (record.transactions as PaymentTransaction[])
    : []
}

export async function simulatePaymentOutcome(
  transactionId: string,
  outcome: PaymentSimulationOutcome,
  verificationCode?: string
): Promise<{ transaction: PaymentTransaction; appointment?: Appointment }> {
  const payload = await apiPost<unknown>(
    `/payments/transactions/${encodeURIComponent(transactionId)}/simulate`,
    { outcome, ...(verificationCode ? { verificationCode } : {}) }
  )
  const record = asRecord(payload)
  const data = asRecord(record.data ?? payload)
  return {
    transaction: (data.transaction ?? data) as PaymentTransaction,
    appointment: data.appointment as Appointment | undefined,
  }
}

export async function createStripeCheckoutSession(
  appointmentId: string,
  options?: { successUrl?: string; cancelUrl?: string }
): Promise<{ checkoutUrl: string; sessionId: string; transaction: PaymentTransaction; idempotentReplay: boolean }> {
  const payload = await apiPost<unknown>(
    `/payments/stripe/appointments/${encodeURIComponent(appointmentId)}/session`,
    options
  )
  const record = asRecord(payload)
  const data = asRecord(record.data ?? payload)
  return {
    checkoutUrl: data.checkoutUrl as string,
    sessionId: data.sessionId as string,
    transaction: (data.transaction ?? data) as PaymentTransaction,
    idempotentReplay: record.idempotentReplay === true,
  }
}

export interface ProviderPaymentStatusResponse {
  transaction: PaymentTransaction
  appointment: Appointment | null
  payment: {
    status: AppointmentPaymentStatus
    method?: PaymentMethodId
    paidAt?: string
  }
}

export interface StripePaymentStatusResponse extends ProviderPaymentStatusResponse {}

export async function createBkashCheckoutSession(
  appointmentId: string
): Promise<{ checkoutUrl: string; paymentId: string; transaction: PaymentTransaction; idempotentReplay: boolean }> {
  const payload = await apiPost<unknown>(
    `/payments/bkash/appointments/${encodeURIComponent(appointmentId)}/session`
  )
  const record = asRecord(payload)
  const data = asRecord(record.data ?? payload)
  return {
    checkoutUrl: data.checkoutUrl as string,
    paymentId: data.paymentId as string,
    transaction: (data.transaction ?? data) as PaymentTransaction,
    idempotentReplay: record.idempotentReplay === true,
  }
}

export async function fetchBkashPaymentStatus(
  paymentId: string
): Promise<ProviderPaymentStatusResponse> {
  const payload = await apiGet<unknown>(
    `/payments/bkash/payments/${encodeURIComponent(paymentId)}`
  )
  return extractData(payload) as ProviderPaymentStatusResponse
}

export async function fetchStripePaymentStatus(
  sessionId: string
): Promise<StripePaymentStatusResponse> {
  const payload = await apiGet<unknown>(
    `/payments/stripe/sessions/${encodeURIComponent(sessionId)}`
  )
  return extractData(payload) as StripePaymentStatusResponse
}
