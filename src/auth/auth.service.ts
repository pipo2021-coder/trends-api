import { ForbiddenException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from 'src/users/users.schema';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
@Injectable()
export class AuthService {
    constructor(private jwtService: JwtService, @InjectModel('User') private readonly model: Model<User>) { }
    async getTokens(userId: any, email: string) {
        const [at, rt] = await Promise.all([
            this.jwtService.signAsync({ sub: userId, email }, {
                secret: process.env.JWT_AT_SECRET,
                expiresIn: '45m',
            }),
            this.jwtService.signAsync({ sub: userId, email }, {
                secret: process.env.JWT_RT_SECRET,
                expiresIn: '7d',
            }),
        ]);

        return { access_token: at, refresh_token: rt };
    }
    async login(dto: any) {
        const user = await this.model.findOne({ email: dto.email });
        if (!user) {
            throw new ForbiddenException('Credenciales incorrectas');
        }
        const passwordMatches = await bcrypt.compare(dto.password, user.password);
        if (!passwordMatches) {
            throw new ForbiddenException('Credenciales incorrectas');
        }
        const tokens = await this.getTokens(user._id, user.email);
        await this.updateRtHash(user, tokens.refresh_token);
        return { tokens, user };
    }
    async refreshTokens(userId: string, rt: string) {
        const user = await this.model.findById(userId);
        if (!user || !user.rttoken) throw new ForbiddenException('Acceso Denegado');
        const rtMatches = await bcrypt.compare(this.sha256(rt), user.rttoken);
        if (!rtMatches) throw new ForbiddenException('Acceso Denegado');
        const tokens = await this.getTokens(user._id, user.email);
        await this.updateRtHash(user, tokens.refresh_token);
        return tokens;
    }
    // bcrypt trunca el input a 72 bytes — un JWT completo se pasa de largo, y dos refresh
    // tokens del mismo usuario comparten sub/email al inicio del payload (solo cambian iat/exp
    // al final), así que sin este pre-hash cualquier token viejo del usuario seguía matcheando
    // el hash "rotado" (probado: 153 caracteres de prefijo idéntico entre dos tokens reales,
    // muy por encima del límite de 72). SHA-256 primero da un input de largo fijo (64 hex chars)
    // que sí depende de los 224 caracteres completos del JWT.
    private sha256(value: string): string {
        return createHash('sha256').update(value).digest('hex');
    }
    // Rota el refresh token guardado (mismo patrón de hash que la password en UsersService.create)
    // — cada refresh invalida el anterior, así un refresh token robado solo sirve una vez.
    private async updateRtHash(user: any, refreshToken: string) {
        const salt = await bcrypt.genSalt(10);
        user.rttoken = await bcrypt.hash(this.sha256(refreshToken), salt);
        await user.save();
    }
}
