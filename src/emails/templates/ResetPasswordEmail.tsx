import {
  Heading,
  Hr,
  Section,
  Text,
} from '@react-email/components'
import * as React from 'react'
import { EmailBase, EmailButton } from '../components'

interface ResetPasswordEmailProps {
  name: string
  resetLink: string
}

export const ResetPasswordEmail = ({
  name,
  resetLink,
}: ResetPasswordEmailProps) => {
  return (
    <EmailBase preview="Restablece tu contraseña de Tienda Salkayyo">
      {/* Badge */}
      <Section style={badgeContainer}>
        <Text style={badge}>🔐 Restablecer contraseña</Text>
      </Section>

      {/* Main Heading */}
      <Heading style={heading}>Restablece tu contraseña</Heading>

      <Text style={paragraph}>{name ? `Hola, ${name}:` : "Hola:"}</Text>

      <Text style={paragraph}>
        Recibimos una solicitud para restablecer la contraseña de tu cuenta de
        Tienda Salkayyo. Haz clic en el botón de abajo para crear una nueva
        contraseña:
      </Text>

      {/* CTA */}
      <Section style={ctaSection}>
        <EmailButton href={resetLink}>Restablecer contraseña</EmailButton>
      </Section>

      <Hr style={divider} />

      {/* Alternative Link */}
      <Text style={smallText}>
        Si el botón no funciona, copia y pega este enlace en tu navegador:
      </Text>
      <Text style={linkText}>{resetLink}</Text>

      <Hr style={divider} />

      {/* Security Notice */}
      <Section style={warningBox}>
        <Text style={warningText}>
          ⚠️ <strong>Aviso de seguridad:</strong> Este enlace vence en 1 hora.
          Si no solicitaste restablecer tu contraseña, ignora este correo o
          contacta a soporte si te preocupa la seguridad de tu cuenta.
        </Text>
      </Section>

      <Text style={tipsTitle}>Consejos para tu contraseña:</Text>
      <Text style={tipsList}>
        • Usa al menos 8 caracteres
        <br />
        • Combina letras mayúsculas y minúsculas
        <br />
        • Agrega números y caracteres especiales
        <br />• No reutilices contraseñas de otros sitios
      </Text>
    </EmailBase>
  );
}

// Styles
const badgeContainer = {
  textAlign: 'center' as const,
  marginBottom: '24px',
}

const badge = {
  backgroundColor: '#2e1a05',
  color: '#FF9900',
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

const ctaSection = {
  textAlign: 'center' as const,
  margin: '32px 0',
}

const divider = {
  borderColor: '#262626',
  margin: '32px 0',
}

const smallText = {
  color: '#666666',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '0 0 8px 0',
  textAlign: 'center' as const,
}

const linkText = {
  color: '#99FF00',
  fontSize: '12px',
  lineHeight: '20px',
  margin: '0',
  textAlign: 'center' as const,
  wordBreak: 'break-all' as const,
}

const warningBox = {
  backgroundColor: '#2e1a05',
  padding: '16px 20px',
  borderRadius: '8px',
  border: '1px solid #FF9900',
}

const warningText = {
  color: '#FFB84D',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '0',
}

const tipsTitle = {
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: '600',
  margin: '24px 0 12px 0',
}

const tipsList = {
  color: '#888888',
  fontSize: '13px',
  lineHeight: '24px',
  margin: '0',
}

export default ResetPasswordEmail
