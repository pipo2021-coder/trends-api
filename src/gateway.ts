import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
    namespace: '/trendsGateway',
    cors: {
        origin: '*',
    },
    transports: ['websocket']
})
export class Gateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server: Server;

    handleConnection(client: Socket) {
        console.log(`Cliente conectado: ${client.id}`);
    }

    handleDisconnect(client: Socket) {
        console.log(`Cliente desconectado: ${client.id}`);
    }

    // Método para emitir los datos de Apify
    emitDatasets(data: any) {
        this.server.emit('new_Datasets', data);
    }
    emitRunStatus(data: any) {
        this.server.emit('runStatus', data);
    }
}