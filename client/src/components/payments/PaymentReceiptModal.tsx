import Button from '@/components/common/Button'
import ButtonLink from '@/components/common/ButtonLink'
import Icon from '@/components/common/Icon'
import type { Appointment, AuthUser, PaymentMethodId, PaymentTransaction } from '@/types'
import { formatDateLong, formatMoney, formatShortDate } from '@/utils/format'

const METHOD_LABELS: Record<PaymentMethodId, string> = {
  stripe: 'Visa / Mastercard via Stripe',
  bkash: 'bKash Mobile Wallet',
  nagad: 'Nagad Mobile Wallet',
  stripe_demo: 'Visa / Mastercard via Stripe (Demo)',
  bkash_demo: 'bKash Mobile Wallet (Demo)',
  nagad_demo: 'Nagad Mobile Wallet (Demo)',
  pay_at_salon: 'Pay at Salon',
}

function getMethodDisplayLabel(method: PaymentMethodId): string {
  return METHOD_LABELS[method] ?? method
}

function getTransactionDisplayId(transaction: PaymentTransaction): string {
  return transaction.transactionId ?? transaction.providerReference ?? transaction.id
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function downloadPaymentReceipt(
  transaction: PaymentTransaction,
  appointment?: Appointment | null,
  customer?: AuthUser | null
): void {
  const txId = getTransactionDisplayId(transaction)
  const invoice = transaction.invoiceNumber ?? `INV-${transaction.id.slice(-8).toUpperCase()}`
  const paidDate = transaction.paidAt ?? transaction.createdAt ?? new Date().toISOString()
  const customerName = transaction.customerName ?? appointment?.customerName ?? customer?.name ?? 'Valued Guest'
  const customerEmail = transaction.customerEmail ?? appointment?.customerEmail ?? customer?.email ?? '—'
  const customerPhone = transaction.customerPhone ?? appointment?.customerPhone ?? customer?.phone ?? '—'
  const amountFormatted = formatMoney(transaction.amount, transaction.currency)
  const methodLabel = getMethodDisplayLabel(transaction.paymentMethod)
  const modeLabel = transaction.simulated
    ? 'DEMO SANDBOX TRANSACTION (NO REAL MONEY CHARGED)'
    : `LIVE / TEST GATEWAY (${transaction.environment})`

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>NF Signature Salon — Receipt ${escapeHtml(invoice)}</title>
<style>
  body { font-family: Georgia, 'Times New Roman', serif; background: #0a0a0a; color: #f5f5f5; margin: 0; padding: 32px; }
  .receipt { max-width: 640px; margin: 0 auto; background: #141414; border: 1px solid #c9a84c; border-radius: 12px; padding: 32px; }
  .brand { color: #c9a84c; letter-spacing: 0.16em; text-transform: uppercase; font-size: 13px; margin: 0 0 6px; }
  h1 { margin: 0 0 8px; font-size: 26px; color: #ffffff; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; border: 1px solid #c9a84c; color: #e8c76d; font-family: Arial, sans-serif; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-family: Arial, sans-serif; font-size: 14px; }
  th, td { text-align: left; padding: 10px 0; border-bottom: 1px solid #2b2b2b; }
  th { color: #b5b0a4; font-weight: 500; width: 42%; }
  td { color: #ffffff; font-weight: 600; text-align: right; }
  .total td, .total th { border-bottom: none; padding-top: 16px; font-size: 17px; color: #e8c76d; }
  .footer { margin-top: 24px; font-family: Arial, sans-serif; font-size: 12px; color: #9c988e; line-height: 1.5; }
</style>
</head>
<body>
  <div class="receipt">
    <p class="brand">NF Signature Salon</p>
    <h1>Payment Receipt</h1>
    <span class="badge">${escapeHtml(modeLabel)}</span>
    <table>
      <tr><th>Receipt / Invoice</th><td>${escapeHtml(invoice)}</td></tr>
      <tr><th>Transaction ID</th><td>${escapeHtml(txId)}</td></tr>
      <tr><th>Payment Date</th><td>${escapeHtml(new Date(paidDate).toLocaleString('en-US'))}</td></tr>
      <tr><th>Customer Name</th><td>${escapeHtml(customerName)}</td></tr>
      <tr><th>Customer Email</th><td>${escapeHtml(customerEmail)}</td></tr>
      <tr><th>Customer Phone</th><td>${escapeHtml(customerPhone)}</td></tr>
      <tr><th>Service</th><td>${escapeHtml(transaction.serviceTitle)}</td></tr>
      <tr><th>Appointment</th><td>${escapeHtml(transaction.appointmentDate)} · ${escapeHtml(transaction.appointmentTime)}</td></tr>
      <tr><th>Payment Method</th><td>${escapeHtml(methodLabel)}</td></tr>
      ${
        transaction.baseAmountUsd !== undefined && transaction.currency === 'BDT'
          ? `<tr><th>Base Price (USD)</th><td>${escapeHtml(formatMoney(transaction.baseAmountUsd, 'USD'))} (1 USD = ${escapeHtml(String(transaction.exchangeRate ?? 120))} BDT)</td></tr>`
          : ''
      }
      <tr class="total"><th>Amount Paid</th><td>${escapeHtml(amountFormatted)}</td></tr>
    </table>
    <p class="footer">
      ${
        transaction.simulated
          ? 'This receipt confirms a simulated academic demo payment for NF Signature Salon. No real funds were debited.'
          : 'This receipt confirms a verified payment transaction for NF Signature Salon.'
      }
    </p>
  </div>
</body>
</html>`

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `NF-Receipt-${txId}.html`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

interface PaymentSuccessCardProps {
  transaction: PaymentTransaction
  appointment?: Appointment | null
  customer?: AuthUser | null
  onReturnToBookings?: () => void
  onClose?: () => void
}

export function PaymentSuccessCard({
  transaction,
  appointment,
  customer,
  onReturnToBookings,
  onClose,
}: PaymentSuccessCardProps) {
  const txId = getTransactionDisplayId(transaction)
  const invoice = transaction.invoiceNumber ?? `INV-${transaction.id.slice(-8).toUpperCase()}`
  const paymentDate = transaction.paidAt ?? transaction.createdAt
  const customerName =
    transaction.customerName ?? appointment?.customerName ?? customer?.name ?? 'Valued Guest'
  const customerEmail =
    transaction.customerEmail ?? appointment?.customerEmail ?? customer?.email ?? '—'
  const methodLabel = getMethodDisplayLabel(transaction.paymentMethod)

  return (
    <div className="nf-payment-success print-receipt" role="status" aria-live="polite">
      <div className="nf-payment-success-header">
        <span className="nf-payment-success-check" aria-hidden="true">
          <Icon name="check" size={28} />
        </span>
        <div>
          <span className={transaction.simulated ? 'nf-demo-pill' : 'nf-live-pill'}>
            <Icon name="shield" size={13} />
            {transaction.simulated ? 'Demo Transaction · Simulated' : 'Verified Gateway Payment'}
          </span>
          <h3>Payment Successful</h3>
          <p>
            {transaction.simulated
              ? 'Your demo payment has been verified and saved. No real money was charged.'
              : 'Your payment has been verified by the gateway and your booking is updated.'}
          </p>
        </div>
      </div>

      <div className="nf-receipt-grid">
        <div className="nf-receipt-section">
          <span className="nf-receipt-section-title">Transaction Details</span>
          <dl className="nf-receipt-list">
            <div>
              <dt>Transaction ID</dt>
              <dd className="nf-mono">{txId}</dd>
            </div>
            <div>
              <dt>Receipt Number</dt>
              <dd className="nf-mono">{invoice}</dd>
            </div>
            <div>
              <dt>Payment Date</dt>
              <dd>{paymentDate ? formatDateLong(paymentDate) : '—'}</dd>
            </div>
            <div>
              <dt>Payment Method</dt>
              <dd>{methodLabel}</dd>
            </div>
            <div>
              <dt>Amount Paid</dt>
              <dd className="nf-receipt-amount">
                {formatMoney(transaction.amount, transaction.currency)}
              </dd>
            </div>
            {transaction.baseAmountUsd !== undefined && transaction.currency === 'BDT' && (
              <div>
                <dt>USD Equivalent</dt>
                <dd>
                  {formatMoney(transaction.baseAmountUsd, 'USD')} (1 USD ={' '}
                  {transaction.exchangeRate ?? 120} BDT)
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="nf-receipt-section">
          <span className="nf-receipt-section-title">Booking &amp; Customer</span>
          <dl className="nf-receipt-list">
            <div>
              <dt>Service</dt>
              <dd>{transaction.serviceTitle}</dd>
            </div>
            <div>
              <dt>Appointment</dt>
              <dd>
                {formatShortDate(transaction.appointmentDate)} · {transaction.appointmentTime}
              </dd>
            </div>
            <div>
              <dt>Booking Reference</dt>
              <dd className="nf-mono">{transaction.appointmentId}</dd>
            </div>
            <div>
              <dt>Customer</dt>
              <dd>{customerName}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{customerEmail}</dd>
            </div>
            <div>
              <dt>Transaction Type</dt>
              <dd>{transaction.simulated ? 'DEMO (Academic Sandbox)' : 'LIVE / Gateway'}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="nf-receipt-actions no-print">
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Icon name="list" size={15} />}
          onClick={() => downloadPaymentReceipt(transaction, appointment, customer)}
        >
          Download Receipt
        </Button>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Icon name="shield" size={15} />}
          onClick={() => window.print()}
        >
          Print Receipt
        </Button>
        {onReturnToBookings ? (
          <Button
            variant="primary"
            size="sm"
            rightIcon={<Icon name="arrow-right" size={15} />}
            onClick={onReturnToBookings}
          >
            Return to My Bookings
          </Button>
        ) : (
          <ButtonLink
            to="/dashboard/appointments"
            variant="primary"
            size="sm"
            rightIcon={<Icon name="arrow-right" size={15} />}
          >
            Return to My Bookings
          </ButtonLink>
        )}
        {onClose && (
          <Button variant="text" size="sm" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </div>
  )
}

interface PaymentReceiptModalProps {
  transaction: PaymentTransaction
  appointment?: Appointment | null
  customer?: AuthUser | null
  onClose: () => void
}

export default function PaymentReceiptModal({
  transaction,
  appointment,
  customer,
  onClose,
}: PaymentReceiptModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Payment receipt">
      <div
        className="modal-card nf-receipt-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="nf-receipt-modal-top no-print">
          <div>
            <span className="nf-receipt-brand">NF SIGNATURE SALON</span>
            <p className="nf-receipt-sub">Official Payment Receipt</p>
          </div>
          <button
            type="button"
            className="payment-panel-close"
            onClick={onClose}
            aria-label="Close receipt"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <PaymentSuccessCard
          transaction={transaction}
          appointment={appointment}
          customer={customer}
          onClose={onClose}
        />
      </div>
    </div>
  )
}
