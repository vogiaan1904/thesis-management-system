import { Inject } from '@nestjs/common';

export const STORAGE_TOKEN = 'STORAGE_INJECT_TOKEN';

export function InjectStorage(): ParameterDecorator {
  return Inject(STORAGE_TOKEN);
}
