/**
 * Utility functions for consistent sorting across the application
 */

/**
 * Sort territory numbers in correct numerical order
 * Handles mixed numeric and alphanumeric cases (1, 2, 10, 11, A, B)
 */
export function sortTerritorioNumeros(numeros: (string | undefined | null)[]): string[] {
  return numeros
    .filter((n): n is string => n != null)
    .sort((a, b) => {
      const numA = parseInt(a, 10);
      const numB = parseInt(b, 10);
      
      // Both are numbers - sort numerically
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      
      // One is number, other is not - numbers first
      if (!isNaN(numA)) return -1;
      if (!isNaN(numB)) return 1;
      
      // Both are strings - sort alphabetically
      return a.localeCompare(b);
    });
}
