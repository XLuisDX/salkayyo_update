import {
  Column,
  Heading,
  Hr,
  Img,
  Row,
  Section,
  Text,
} from '@react-email/components'
import * as React from 'react'
import { EmailBase, EmailButton } from '../components'

interface OrderItem {
  title: string
  quantity: number
  price: number
  image?: string
}

interface OrderCancelledEmailProps {
  orderId: string
  customerName: string
  items: OrderItem[]
  currency?: 'USD' | 'EUR'
  total: number
  reason?: string
  refundStatus?: 'pending' | 'processed' | 'completed'
  appUrl?: string
}

export const OrderCancelledEmail = ({
  orderId,
  customerName,
  items,
  currency,
  total,
  reason,
  refundStatus = "pending",
  appUrl = "https://salkayyo.com",
}: OrderCancelledEmailProps) => {
  const symbol = currency === 'EUR' ? '\u20ac' : '$'
  const orderNumber = orderId.slice(0, 8).toUpperCase();

  const getRefundStatusText = () => {
    switch (refundStatus) {
      case "completed":
        return "Tu reembolso ya fue procesado y debería reflejarse en tu cuenta en un plazo de 5 a 10 días hábiles.";
      case "processed":
        return "Tu reembolso está en proceso. Debería reflejarse en tu cuenta en un plazo de 5 a 10 días hábiles.";
      default:
        return "Si realizaste un pago, el reembolso se procesará automáticamente en un plazo de 3 a 5 días hábiles.";
    }
  };

  return (
    <EmailBase preview={`El pedido #${orderNumber} fue cancelado`}>
      {/* Badge */}
      <Section style={badgeContainer}>
        <Text style={badge}>❌ Pedido cancelado</Text>
      </Section>

      {/* Main Heading */}
      <Heading style={heading}>Tu pedido fue cancelado</Heading>

      <Text style={paragraph}>
        {customerName ? `Hola, ${customerName}:` : "Hola:"}
      </Text>

      <Text style={paragraph}>
        Tu pedido #{orderNumber} fue cancelado.
        {reason && ` Motivo: ${reason}`}
      </Text>

      {/* Order Info */}
      <Section style={orderBox}>
        <Text style={orderLabel}>Pedido cancelado</Text>
        <Text style={orderNumber_}>{orderNumber}</Text>
        <Text style={orderTotal}>Total: {symbol}{total.toFixed(2)}</Text>
      </Section>

      {/* Items */}
      <Hr style={divider} />
      <Text style={sectionTitle}>Artículos de este pedido</Text>

      {items.map((item, index) => (
        <Section key={index} style={itemRow}>
          <Row>
            <Column style={itemImageCol}>
              {item.image ? (
                <Img
                  src={item.image}
                  width="50"
                  height="50"
                  alt={item.title}
                  style={itemImage}
                />
              ) : (
                <Section style={itemPlaceholder}>
                  <Text style={itemPlaceholderText}>📦</Text>
                </Section>
              )}
            </Column>
            <Column style={itemDetailsCol}>
              <Text style={itemTitle}>{item.title}</Text>
              <Text style={itemQuantity}>
                Cant.: {item.quantity} × {symbol}{item.price.toFixed(2)}
              </Text>
            </Column>
          </Row>
        </Section>
      ))}

      <Hr style={divider} />

      {/* Refund Info */}
      <Section style={refundBox}>
        <Text style={refundIcon}>💰</Text>
        <Text style={refundTitle}>Información del reembolso</Text>
        <Text style={refundText}>{getRefundStatusText()}</Text>
      </Section>

      {/* CTA */}
      <Section style={ctaSection}>
        <Text style={ctaText}>
          ¿Quieres volver a comprar? Explora nuestros productos más recientes:
        </Text>
        <EmailButton href={`${appUrl}/products`}>Seguir comprando</EmailButton>
      </Section>

      {/* Support */}
      <Section style={supportBox}>
        <Text style={supportText}>
          Si tienes alguna pregunta sobre esta cancelación o tu reembolso, no
          dudes en contactar a nuestro equipo de soporte.
        </Text>
        <EmailButton href={`${appUrl}/support`} variant="outline">
          Contactar a soporte
        </EmailButton>
      </Section>
    </EmailBase>
  );
};

// Styles
const badgeContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
}

const badge = {
  backgroundColor: '#2e0505',
  color: '#FF4444',
  padding: '8px 16px',
  borderRadius: '20px',
  fontSize: '12px',
  fontWeight: '600',
  letterSpacing: '1px',
  display: 'inline-block',
  margin: '0',
}

const heading = {
  color: '#ffffff',
  fontSize: '28px',
  fontWeight: '700',
  lineHeight: '36px',
  margin: '0 0 24px 0',
  textAlign: 'center' as const,
}

const paragraph = {
  color: '#a3a3a3',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '0 0 16px 0',
}

const orderBox = {
  backgroundColor: '#1a1a1a',
  padding: '24px',
  borderRadius: '12px',
  border: '1px solid #262626',
  textAlign: 'center' as const,
  marginTop: '24px',
}

const orderLabel = {
  color: '#666666',
  fontSize: '12px',
  fontWeight: '600',
  letterSpacing: '1px',
  textTransform: 'uppercase' as const,
  margin: '0 0 8px 0',
}

const orderNumber_ = {
  color: '#FF4444',
  fontSize: '28px',
  fontWeight: '700',
  letterSpacing: '2px',
  margin: '0 0 8px 0',
  textDecoration: 'line-through',
}

const orderTotal = {
  color: '#888888',
  fontSize: '16px',
  margin: '0',
}

const divider = {
  borderColor: '#262626',
  margin: '32px 0',
}

const sectionTitle = {
  color: '#ffffff',
  fontSize: '16px',
  fontWeight: '600',
  margin: '0 0 16px 0',
}

const itemRow = {
  marginBottom: '12px',
  opacity: '0.6',
}

const itemImageCol = {
  width: '60px',
}

const itemImage = {
  borderRadius: '8px',
  objectFit: 'cover' as const,
  filter: 'grayscale(100%)',
}

const itemPlaceholder = {
  width: '50px',
  height: '50px',
  backgroundColor: '#262626',
  borderRadius: '8px',
  textAlign: 'center' as const,
  lineHeight: '50px',
}

const itemPlaceholderText = {
  fontSize: '20px',
  margin: '0',
  lineHeight: '50px',
}

const itemDetailsCol = {
  paddingLeft: '12px',
  verticalAlign: 'middle' as const,
}

const itemTitle = {
  color: '#888888',
  fontSize: '14px',
  fontWeight: '500',
  margin: '0 0 4px 0',
}

const itemQuantity = {
  color: '#555555',
  fontSize: '13px',
  margin: '0',
}

const refundBox = {
  backgroundColor: '#1a2e05',
  padding: '24px',
  borderRadius: '12px',
  border: '1px solid #99FF00',
  textAlign: 'center' as const,
}

const refundIcon = {
  fontSize: '32px',
  margin: '0 0 12px 0',
}

const refundTitle = {
  color: '#99FF00',
  fontSize: '18px',
  fontWeight: '600',
  margin: '0 0 12px 0',
}

const refundText = {
  color: '#BBFF66',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0',
}

const ctaSection = {
  textAlign: 'center' as const,
  margin: '32px 0',
}

const ctaText = {
  color: '#888888',
  fontSize: '14px',
  margin: '0 0 16px 0',
}

const supportBox = {
  backgroundColor: '#1a1a1a',
  padding: '24px',
  borderRadius: '12px',
  border: '1px solid #262626',
  textAlign: 'center' as const,
}

const supportText = {
  color: '#888888',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0 0 16px 0',
}

export default OrderCancelledEmail
