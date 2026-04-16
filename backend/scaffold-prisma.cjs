const fs = require('fs');
const path = require('path');

const modulesDir = path.join(__dirname, 'src', 'modules');
if (!fs.existsSync(modulesDir)) process.exit(0);
const modules = fs.readdirSync(modulesDir);

function toPascalCase(str) {
  return str.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join('');
}

for (const mod of modules) {
  const stat = fs.statSync(path.join(modulesDir, mod));
  if (!stat.isDirectory()) continue;

  const prismaModelName = mod.replace(/-/g, '_');
  const pascalName = toPascalCase(mod);

  const servicePath = path.join(modulesDir, mod, `${mod}.service.ts`);
  const serviceContent = `import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class ${pascalName}Service {
  constructor(private prisma: PrismaService) {}

  findAll() {
    // @ts-ignore
    return this.prisma.${prismaModelName}.findMany();
  }

  findOne(id: string) {
    // @ts-ignore
    return this.prisma.${prismaModelName}.findUnique({ where: { id } });
  }

  create(data: any) {
    // @ts-ignore
    return this.prisma.${prismaModelName}.create({ data });
  }

  update(id: string, data: any) {
    // @ts-ignore
    return this.prisma.${prismaModelName}.update({ where: { id }, data });
  }

  remove(id: string) {
    // @ts-ignore
    return this.prisma.${prismaModelName}.delete({ where: { id } });
  }
}
`;

  if (fs.existsSync(servicePath)) {
    fs.writeFileSync(servicePath, serviceContent);
  }

  const controllerPath = path.join(modulesDir, mod, `${mod}.controller.ts`);
  const controllerContent = `import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ${pascalName}Service } from './${mod}.service';

@Controller('${mod}')
export class ${pascalName}Controller {
  constructor(private readonly service: ${pascalName}Service) {}

  @Post()
  create(@Body() data: any) {
    return this.service.create(data);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() data: any) {
    return this.service.update(id, data);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
`;
  
  if (fs.existsSync(controllerPath)) {
    fs.writeFileSync(controllerPath, controllerContent);
  }
}

console.log('Successfully injected Prisma CRUD into all services and controllers!');
