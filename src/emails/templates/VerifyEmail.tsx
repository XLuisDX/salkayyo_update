import {
  Heading,
  Hr,
  Section,
  Text,
} from '@react-email/components'
import * as React from 'react'
import { EmailBase, EmailButton } from "../components";

interface VerifyEmailProps {
  name: string;
  verificationLink: string;
}

export const VerifyEmail = ({ name, verificationLink }: VerifyEmailProps) => {
  return (
    <EmailBase preview="Confirma tu correo en Tienda Salkayyo">
      {/* Badge */}
      <Section style={badgeContainer}>
        <Text style={badge}>📧 Verificación de correo</Text>
      </Section>

      {/* Main Heading */}
      <Heading style={heading}>Verifica tu correo</Heading>

      <Text style={paragraph}>{name ? `Hola, ${name}:` : "Hola:"}</Text>

      <Text style={paragraph}>
        ¡Gracias por registrarte en Tienda Salkayyo! Haz clic en el botón de
        abajo para confirmar tu correo y desbloquear todas las funciones.
      </Text>

      {/* CTA */}
      <Section style={ctaSection}>
        <EmailButton href={verificationLink}>Verificar mi correo</EmailButton>
      </Section>

      <Hr style={divider} />

      {/* Security Notice */}
      <Section style={noticeBox}>
        <Text style={noticeText}>
          🔒 Este enlace solo es válido por poco tiempo. Si vence, solicita uno
          nuevo desde la página de verificación. Si no creaste una cuenta en
          Tienda Salkayyo, puedes ignorar este correo sin problema.
        </Text>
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

const paragraph = {
  color: '#a3a3a3',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '0 0 16px 0',
}

const ctaSection = {
  textAlign: "center" as const,
  margin: "32px 0",
};

const divider = {
  borderColor: '#262626',
  margin: '32px 0',
}

const noticeBox = {
  backgroundColor: '#1a1a1a',
  padding: '16px 20px',
  borderRadius: '8px',
  border: '1px solid #262626',
}

const noticeText = {
  color: '#888888',
  fontSize: '13px',
  lineHeight: '20px',
  margin: '0',
}

export default VerifyEmail
