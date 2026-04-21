import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { parseStudentId } from '../../shared/utils/student-id-parser';

@ValidatorConstraint({ async: false })
export class IsStudentIdConstraint implements ValidatorConstraintInterface {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  validate(studentId: any, args: ValidationArguments): boolean {
    if (typeof studentId !== 'string') {
      return false;
    }
    return parseStudentId(studentId).isValid;
  }

  defaultMessage(args: ValidationArguments): string {
    const studentId = args.value;
    const result = parseStudentId(studentId);
    return (
      result.errorMessage ||
      'Invalid student ID format. Expected: ITMMPPBBXXX (e.g., ITCSIU22241)'
    );
  }
}

/**
 * Custom validator decorator for CSE-HCMIU student ID format
 *
 * Format: ITMMPPBBXXX
 * - IT: Department (always IT for CSE)
 * - MM: Major code (CS, IT, DS, CE, NE)
 * - PP: Program code (IU, CQ, CN, B2, SN, VH, TX, WE, PT)
 * - BB: Batch year (2 digits, e.g., 22 for 2022)
 * - XXX: Sequence number (3 digits)
 *
 * Example: ITCSIU22241 = IT dept + CS major + IU program + batch 22 + seq 241
 */
export function IsStudentId(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsStudentIdConstraint,
    });
  };
}
