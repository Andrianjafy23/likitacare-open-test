import { BadRequestException, Body, Controller, Param, Post } from '@nestjs/common';
import { commandSchema } from './command.schema.js';
import { CommandsService } from './commands.service.js';
@Controller('monitors/:id/commands')
export class CommandsController {
  constructor(private readonly commands: CommandsService) {}
  @Post() async send(@Param('id') id: string, @Body() body: unknown) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || id.toLowerCase() === 'all') throw new BadRequestException('Invalid monitor identifier.');
    const parsed = commandSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid monitor command.');
    await this.commands.send(id, parsed.data);
    return { accepted: true };
  }
}
