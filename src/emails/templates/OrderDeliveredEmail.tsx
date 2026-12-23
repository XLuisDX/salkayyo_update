import {
  Column,
  Heading,
  Hr,
  Row,
  Section,
  Text,
} from '@react-email/components'
import * as React from 'react'
import { EmailBase, EmailButton } from '../components'

interface OrderDeliveredEmailProps {
  orderId: string
  customerName: string
  deliveredAt: string
  appUrl?: string
}

export const OrderDeliveredEmail = ({
  orderId,
  customerName,
  deliveredAt,
  appUrl = "https://salkayyo.com",
}: OrderDeliveredEmailProps) => {
  const orderNumber = orderId.slice(0, 8).toUpperCase();

  return (
    <EmailBase preview={`¡Tu pedido #${orderNumber} fue entregado!`}>
      {/* Badge */}
      <Section style={badgeContainer}>
        <Text style={badge}>✅ Entregado</Text>
      </Section>

      {/* Main Heading */}
      <Heading style={heading}>¡Tu pedido llegó!</Heading>

      <Text style={paragraph}>
        {customerName ? `Hola, ${customerName}:` : "Hola:"}
      </Text>

      <Text style={paragraph}>
        ¡Buenas noticias! Tu pedido #{orderNumber} fue entregado. ¡Esperamos que
        te encante tu compra!
      </Text>

      {/* Delivery Info */}
      <Section style={deliveryBox}>
        <Text style={deliveryIcon}>🎉</Text>
        <Text style={deliveryTitle}>Entregado con éxito</Text>
        <Text style={deliveryDate}>Entregado el {deliveredAt}</Text>
      </Section>

      {/* Progress Indicator - Complete */}
      <Section style={progressSection}>
        <Row>
          <Column style={progressStep}>
            <Text style={stepDot}>✓</Text>
            <Text style={stepLabel}>Pedido</Text>
          </Column>
          <Column style={progressStep}>
            <Text style={stepDot}>✓</Text>
            <Text style={stepLabel}>Empacado</Text>
          </Column>
          <Column style={progressStep}>
            <Text style={stepDot}>✓</Text>
            <Text style={stepLabel}>Enviado</Text>
          </Column>
          <Column style={progressStepComplete}>
            <Text style={stepDotComplete}>✓</Text>
            <Text style={stepLabelComplete}>Entregado</Text>
          </Column>
        </Row>
      </Section>

      <Hr style={divider} />

      {/* Review Request */}
      <Section style={reviewSection}>
        <Text style={reviewTitle}>¿Cómo fue tu experiencia?</Text>
        <Text style={reviewText}>
          ¡Nos encantaría conocer tu opinión! Compártela para ayudar a otros
          compradores y ayudarnos a mejorar.
        </Text>

        <Section style={starsSection}>
          <Text style={stars}>⭐ ⭐ ⭐ ⭐ ⭐</Text>
        </Section>

        <EmailButton href={`${appUrl}/orders/${orderId}?review=true`}>
          Dejar una reseña
        </EmailButton>
      </Section>

      <Hr style={divider} />

      {/* Issue? */}
      <Section style={issueBox}>
        <Text style={issueTitle}>¿Algún problema con tu pedido?</Text>
        <Text style={issueText}>
          Si algo no está bien, estamos para ayudarte. Contacta a nuestro equipo
          de soporte y lo resolveremos.
        </Text>
        <EmailButton href={`${appUrl}/support`} variant="outline">
          Contactar a soporte
        </EmailButton>
      </Section>

      <Text style={smallText}>¡Gracias por comprar en Tienda Salkayyo!</Text>
    </EmailBase>
  );
};

// Styles
const badgeContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
}

const badge = {
  backgroundColor: '#052e1a',
  color: '#00FF88',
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

const deliveryBox = {
  backgroundColor: '#052e1a',
  padding: '32px',
  borderRadius: '12px',
  border: '1px solid #00FF88',
  textAlign: 'center' as const,
  marginTop: '24px',
}

const deliveryIcon = {
  fontSize: '48px',
  margin: '0 0 16px 0',
}

const deliveryTitle = {
  color: '#00FF88',
  fontSize: '20px',
  fontWeight: '700',
  margin: '0 0 8px 0',
}

const deliveryDate = {
  color: '#88FFBB',
  fontSize: '14px',
  margin: '0',
}

const progressSection = {
  marginTop: '32px',
  padding: '0 20px',
}

const progressStep = {
  textAlign: 'center' as const,
}

const progressStepComplete = {
  textAlign: 'center' as const,
}

const stepDot = {
  color: '#00FF88',
  fontSize: '16px',
  margin: '0',
}

const stepDotComplete = {
  color: '#00FF88',
  fontSize: '18px',
  fontWeight: '700',
  margin: '0',
}

const stepLabel = {
  color: '#666666',
  fontSize: '11px',
  margin: '4px 0 0 0',
}

const stepLabelComplete = {
  color: '#00FF88',
  fontSize: '11px',
  fontWeight: '600',
  margin: '4px 0 0 0',
}

const divider = {
  borderColor: '#262626',
  margin: '32px 0',
}

const reviewSection = {
  textAlign: 'center' as const,
}

const reviewTitle = {
  color: '#ffffff',
  fontSize: '18px',
  fontWeight: '600',
  margin: '0 0 12px 0',
}

const reviewText = {
  color: '#888888',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0 0 20px 0',
}

const starsSection = {
  marginBottom: '20px',
}

const stars = {
  fontSize: '32px',
  letterSpacing: '8px',
  margin: '0',
}

const issueBox = {
  backgroundColor: '#1a1a1a',
  padding: '24px',
  borderRadius: '12px',
  border: '1px solid #262626',
  textAlign: 'center' as const,
}

const issueTitle = {
  color: '#ffffff',
  fontSize: '16px',
  fontWeight: '600',
  margin: '0 0 8px 0',
}

const issueText = {
  color: '#888888',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0 0 16px 0',
}

const smallText = {
  color: '#666666',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '24px 0 0 0',
  textAlign: 'center' as const,
}

export default OrderDeliveredEmail
