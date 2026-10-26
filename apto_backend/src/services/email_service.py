import smtplib
import os
import logging
from email.message import EmailMessage

logger = logging.getLogger(__name__)

class EmailService:
    def __init__(self):
        self.smtp_host = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
        self.smtp_port = int(os.environ.get('SMTP_PORT', 587))
        self.smtp_user = os.environ.get('SMTP_USER')
        self.smtp_password = os.environ.get('SMTP_PASSWORD')

    def is_configured(self):
        return bool(self.smtp_user and self.smtp_password)

    def send_email(self, to_email, subject, body_html=None, body_text=None):
        if not self.is_configured():
            logger.error("EmailService: As credenciais SMTP não estão configuradas.")
            raise Exception("Servidor de e-mail não configurado.")

        msg = EmailMessage()
        msg['Subject'] = subject
        msg['From'] = self.smtp_user
        msg['To'] = to_email

        if body_text:
            msg.set_content(body_text)
            
        if body_html:
            if body_text:
                msg.add_alternative(body_html, subtype='html')
            else:
                msg.set_content(body_html, subtype='html')

        try:
            if self.smtp_port == 465:
                with smtplib.SMTP_SSL(self.smtp_host, self.smtp_port) as server:
                    server.login(self.smtp_user, self.smtp_password)
                    server.send_message(msg)
                    logger.info(f"E-mail enviado com sucesso para {to_email} via SSL")
                    return True
            else:
                with smtplib.SMTP(self.smtp_host, self.smtp_port) as server:
                    server.starttls()
                    server.login(self.smtp_user, self.smtp_password)
                    server.send_message(msg)
                    logger.info(f"E-mail enviado com sucesso para {to_email} via TLS")
                    return True
        except Exception as e:
            logger.error(f"Erro ao enviar e-mail para {to_email}: {e}")
            raise e
