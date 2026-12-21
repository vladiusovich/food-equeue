import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ConfigService } from "@nestjs/config";
import { SeederService } from "./modules/dev/seeder/services/seeder.service";

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    const seederService = app.get(SeederService);
    const configService = app.get(ConfigService);

    if (configService.get<boolean>("SEED_DEMO_DATA", false)) {
        await seederService.seed();
    }

    const port = configService.get<number>("PORT", 3000);

    // No CORS: browsers reach the API only through the web app's origin (nginx / vite proxy),
    // and the session cookies must not be usable from other origins anyway.

    await app.listen(port);

    console.log(`Application is running on: ${await app.getUrl()}`);
}

bootstrap();
