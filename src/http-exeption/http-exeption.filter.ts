import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly notifications: NotificationsService) { }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Error interno del servidor';

    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      message = typeof response === 'object' ? (response as any).message : response;
    } else if (exception instanceof Error) {
      // Aquí capturas errores de Axios, Base de datos, etc.
      message = exception.message;
    }

    // Loguear el error original para el desarrollador (tú) — incluye método/ruta, porque el
    // objeto exception solo no dice qué endpoint la disparó (crítico para diagnosticar 401s
    // que aparecen sin que quede claro quién llamó a qué).
    console.error(`Excepción capturada [${request.method} ${request.url}]:`, exception);

    if (status >= 500) {
      const errorDetail = `
📌 *Ruta:* ${request.url}
🛠️ *Método:* ${request.method}
❌ *Error:* ${JSON.stringify(message)}
⏰ *Timestamp:* ${new Date().toLocaleString('es-BO')}
      `;
      this.notifications.sendWhatsAppError(errorDetail);
    }

    response.status(status).json({
      statusCode: status,
      message: message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}