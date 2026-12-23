import {
  Heading,
  Hr,
  Section,
  Text,
} from '@react-email/components'
import * as React from 'react'
import { EmailBase, EmailButton } from '../components'

interface WelcomeEmailProps {
  name: string
  appUrl?: string
}

export const WelcomeEmail = ({
  name,
  appUrl = "https://salkayyo.com",
}: WelcomeEmailProps) => {
  return (
    <EmailBase preview={`¡Bienvenido a Tienda Salkayyo, ${name}!`}>
      {/* Welcome Badge */}
      <Section style={badgeContainer}>
        <Text style={badge}>✨ Bienvenido</Text>
      </Section>

      {/* Main Heading */}
      <Heading style={heading}>
        ¡Bienvenido a <span style={accentText}>Tienda Salkayyo</span>, {name}!
      </Heading>

      <Text style={paragraph}>
        Nos encanta que te unas a nuestra comunidad de compradores inteligentes.
        Tu cuenta se creó correctamente y ya puedes explorar nuestra colección
        seleccionada.
      </Text>

      <Hr style={divider} />

      {/* Features */}
      <Section style={featuresSection}>
        <Text style={featureTitle}>Lo que puedes hacer ahora:</Text>

        <Section style={feature}>
          <Text style={featureIcon}>🛍️</Text>
          <Text style={featureText}>
            <strong>Compra productos exclusivos</strong>
            <br />
            Explora nuestra colección premium a precios competitivos
          </Text>
        </Section>

        <Section style={feature}>
          <Text style={featureIcon}>📦</Text>
          <Text style={featureText}>
            <strong>Sigue tus pedidos</strong>
            <br />
            Actualizaciones en tiempo real de tus compras
          </Text>
        </Section>

        <Section style={feature}>
          <Text style={featureIcon}>💰</Text>
          <Text style={featureText}>
            <strong>Pedidos por WhatsApp</strong>
            <br />
            Envía tu pedido a nuestro equipo de ventas con un solo toque
          </Text>
        </Section>
      </Section>

      <Hr style={divider} />

      {/* CTA */}
      <Section style={ctaSection}>
        <EmailButton href={`${appUrl}/products`}>Empezar a comprar</EmailButton>
      </Section>

      <Text style={smallText}>
        ¿Tienes preguntas? Solo responde a este correo, ¡estamos para ayudarte!
      </Text>
    </EmailBase>
  );
};

// Styles
const badgeContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
}

const badge = {
  backgroundColor: '#1a2e05',
  color: '#99FF00',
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

const accentText = {
  color: '#99FF00',
}

const paragraph = {
  color: '#a3a3a3',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '0 0 24px 0',
  textAlign: 'center' as const,
}

const divider = {
  borderColor: '#262626',
  margin: '32px 0',
}

const featuresSection = {
  padding: '0',
}

const featureTitle = {
  color: '#ffffff',
  fontSize: '18px',
  fontWeight: '600',
  margin: '0 0 24px 0',
}

const feature = {
  marginBottom: '20px',
  display: 'flex',
  alignItems: 'flex-start',
}

const featureIcon = {
  fontSize: '24px',
  margin: '0 16px 0 0',
  lineHeight: '1',
}

const featureText = {
  color: '#d4d4d4',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0',
}

const ctaSection = {
  textAlign: 'center' as const,
  margin: '32px 0',
}

const smallText = {
  color: '#666666',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '24px 0 0 0',
  textAlign: 'center' as const,
}

export default WelcomeEmail
