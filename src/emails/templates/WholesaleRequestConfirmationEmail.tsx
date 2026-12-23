import { Heading, Section, Text } from '@react-email/components'
import * as React from 'react'
import { EmailBase, EmailButton } from '../components'

interface WholesaleRequestConfirmationEmailProps {
  contactName: string
  appUrl?: string
}

export const WholesaleRequestConfirmationEmail = ({
  contactName,
  appUrl = "https://salkayyo.com",
}: WholesaleRequestConfirmationEmailProps) => {
  return (
    <EmailBase preview="Recibimos tu solicitud de mayoreo - Tienda Salkayyo">
      <Section style={badgeContainer}>
        <Text style={badge}>🏢 Mayoreo</Text>
      </Section>

      <Heading style={heading}>
        ¡Gracias, <span style={accentText}>{contactName}</span>!
      </Heading>

      <Text style={paragraph}>
        Recibimos tu solicitud de cotización de mayoreo y nuestro equipo ya la
        está revisando. Un miembro de nuestro equipo comercial se pondrá en
        contacto contigo dentro de 24-48 horas con una cotización personalizada
        según tus necesidades.
      </Text>

      <Section style={infoBox}>
        <Text style={infoText}>
          Mientras tanto, te invitamos a explorar nuestro catálogo completo para
          conocer todo lo que ofrecemos.
        </Text>
      </Section>

      <Section style={ctaSection}>
        <EmailButton href={`${appUrl}/products`}>Ver productos</EmailButton>
      </Section>

      <Text style={smallText}>
        ¿Tienes preguntas mientras tanto? Responde a este correo o escríbenos a
        support@salkayyo.com.
      </Text>
    </EmailBase>
  );
};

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

const infoBox = {
  backgroundColor: '#1a1a1a',
  padding: '20px',
  borderRadius: '8px',
  border: '1px solid #262626',
  marginBottom: '32px',
}

const infoText = {
  color: '#d4d4d4',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0',
  textAlign: 'center' as const,
}

const ctaSection = {
  textAlign: 'center' as const,
  margin: '32px 0',
}

const smallText = {
  color: '#666666',
  fontSize: '12px',
  lineHeight: '20px',
  margin: '0',
  textAlign: 'center' as const,
}

export default WholesaleRequestConfirmationEmail
