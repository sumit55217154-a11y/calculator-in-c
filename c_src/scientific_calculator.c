/*
 * scientific_calculator.c
 * Standard C11 Scientific Calculator with:
 *   - Recursive-descent expression evaluator
 *   - Trigonometric, hyperbolic, logarithmic, exponential, and combinatorial math
 *   - DEG / RAD angle mode support
 *   - Interactive menu-driven CLI & single-shot --eval CLI mode
 *
 * Compile:
 *   gcc -std=c11 -O2 -Wall -Wextra scientific_calculator.c -o scientific_calculator -lm
 */

#include <ctype.h>
#include <errno.h>
#include <math.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

#ifndef M_E
#define M_E 2.71828182845904523536
#endif

#define GOLDEN_RATIO 1.61803398874989484820
#define MAX_INPUT_LEN 1024

typedef enum {
    ANGLE_DEG = 0,
    ANGLE_RAD = 1
} AngleMode;

typedef struct {
    const char *cursor;
    AngleMode angle_mode;
    double last_ans;
    bool has_error;
    char error_msg[256];
} ParserState;

/* Forward declarations for recursive-descent parser */
static double parse_expression(ParserState *ps);
static double parse_term(ParserState *ps);
static double parse_power(ParserState *ps);
static double parse_unary(ParserState *ps);
static double parse_postfix(ParserState *ps);
static double parse_primary(ParserState *ps);

static void set_error(ParserState *ps, const char *msg) {
    if (!ps->has_error) {
        ps->has_error = true;
        snprintf(ps->error_msg, sizeof(ps->error_msg), "%s", msg);
    }
}

static void skip_whitespace(ParserState *ps) {
    while (*ps->cursor && isspace((unsigned char)*ps->cursor)) {
        ps->cursor++;
    }
}

static double to_radians(double angle, AngleMode mode) {
    return (mode == ANGLE_DEG) ? (angle * M_PI / 180.0) : angle;
}

static double from_radians(double rad, AngleMode mode) {
    return (mode == ANGLE_DEG) ? (rad * 180.0 / M_PI) : rad;
}

static double calc_factorial(double n, ParserState *ps) {
    if (isnan(n) || isinf(n)) {
        set_error(ps, "Math domain error in factorial");
        return 0.0;
    }
    double rounded = round(n);
    if (fabs(n - rounded) > 1e-9 || rounded < 0.0) {
        set_error(ps, "Factorial requires a non-negative integer");
        return 0.0;
    }
    if (rounded > 170.0) {
        set_error(ps, "Factorial overflow (max 170!)");
        return 0.0;
    }
    double res = 1.0;
    for (int i = 2; i <= (int)rounded; i++) {
        res *= (double)i;
    }
    return res;
}

static double calc_npr(double n_val, double r_val, ParserState *ps) {
    double n = round(n_val);
    double r = round(r_val);
    if (fabs(n_val - n) > 1e-9 || fabs(r_val - r) > 1e-9 || n < 0.0 || r < 0.0 || r > n) {
        set_error(ps, "nPr requires integers with 0 <= r <= n");
        return 0.0;
    }
    if (n > 170.0) {
        set_error(ps, "nPr overflow (max n = 170)");
        return 0.0;
    }
    double res = 1.0;
    for (int i = 0; i < (int)r; i++) {
        res *= (n - (double)i);
    }
    return res;
}

static double calc_ncr(double n_val, double r_val, ParserState *ps) {
    double n = round(n_val);
    double r = round(r_val);
    if (fabs(n_val - n) > 1e-9 || fabs(r_val - r) > 1e-9 || n < 0.0 || r < 0.0 || r > n) {
        set_error(ps, "nCr requires integers with 0 <= r <= n");
        return 0.0;
    }
    if (r > n - r) {
        r = n - r;
    }
    double res = 1.0;
    for (int i = 1; i <= (int)r; i++) {
        res = res * (n - (double)r + (double)i) / (double)i;
    }
    return res;
}

static int iequals(const char *a, const char *b) {
    while (*a && *b) {
        if (tolower((unsigned char)*a) != tolower((unsigned char)*b)) {
            return 0;
        }
        a++;
        b++;
    }
    return *a == '\0' && *b == '\0';
}

static double invoke_function(const char *name, const double *args, int argc, ParserState *ps) {
    if (argc == 1) {
        double x = args[0];
        if (iequals(name, "sin")) {
            double r = to_radians(x, ps->angle_mode);
            double v = sin(r);
            return (fabs(v) < 1e-15) ? 0.0 : v;
        }
        if (iequals(name, "cos")) {
            double r = to_radians(x, ps->angle_mode);
            double v = cos(r);
            return (fabs(v) < 1e-15) ? 0.0 : v;
        }
        if (iequals(name, "tan")) {
            double r = to_radians(x, ps->angle_mode);
            if (fabs(cos(r)) < 1e-14) {
                set_error(ps, "tan undefined at odd multiples of 90 deg");
                return 0.0;
            }
            double v = tan(r);
            return (fabs(v) < 1e-15) ? 0.0 : v;
        }
        if (iequals(name, "asin")) {
            if (x < -1.0 || x > 1.0) {
                set_error(ps, "asin domain error: input must be in [-1, 1]");
                return 0.0;
            }
            return from_radians(asin(x), ps->angle_mode);
        }
        if (iequals(name, "acos")) {
            if (x < -1.0 || x > 1.0) {
                set_error(ps, "acos domain error: input must be in [-1, 1]");
                return 0.0;
            }
            return from_radians(acos(x), ps->angle_mode);
        }
        if (iequals(name, "atan")) {
            return from_radians(atan(x), ps->angle_mode);
        }
        if (iequals(name, "sinh")) return sinh(x);
        if (iequals(name, "cosh")) return cosh(x);
        if (iequals(name, "tanh")) return tanh(x);
        if (iequals(name, "asinh")) return asinh(x);
        if (iequals(name, "acosh")) {
            if (x < 1.0) {
                set_error(ps, "acosh domain error: input must be >= 1");
                return 0.0;
            }
            return acosh(x);
        }
        if (iequals(name, "atanh")) {
            if (x <= -1.0 || x >= 1.0) {
                set_error(ps, "atanh domain error: input must be in (-1, 1)");
                return 0.0;
            }
            return atanh(x);
        }
        if (iequals(name, "sqrt")) {
            if (x < 0.0) {
                set_error(ps, "sqrt domain error: negative input");
                return 0.0;
            }
            return sqrt(x);
        }
        if (iequals(name, "cbrt")) return cbrt(x);
        if (iequals(name, "ln") || iequals(name, "log")) {
            if (x <= 0.0) {
                set_error(ps, "ln domain error: input must be > 0");
                return 0.0;
            }
            return log(x);
        }
        if (iequals(name, "log10")) {
            if (x <= 0.0) {
                set_error(ps, "log10 domain error: input must be > 0");
                return 0.0;
            }
            return log10(x);
        }
        if (iequals(name, "log2")) {
            if (x <= 0.0) {
                set_error(ps, "log2 domain error: input must be > 0");
                return 0.0;
            }
            return log2(x);
        }
        if (iequals(name, "exp")) return exp(x);
        if (iequals(name, "pow10")) return pow(10.0, x);
        if (iequals(name, "abs") || iequals(name, "fabs")) return fabs(x);
        if (iequals(name, "ceil")) return ceil(x);
        if (iequals(name, "floor")) return floor(x);
        if (iequals(name, "round")) return round(x);
        if (iequals(name, "fact")) return calc_factorial(x, ps);
        if (iequals(name, "deg")) return x * 180.0 / M_PI;
        if (iequals(name, "rad")) return x * M_PI / 180.0;
    } else if (argc == 2) {
        double a = args[0];
        double b = args[1];
        if (iequals(name, "pow")) return pow(a, b);
        if (iequals(name, "mod") || iequals(name, "fmod")) {
            if (b == 0.0) {
                set_error(ps, "Division by zero in mod()");
                return 0.0;
            }
            return fmod(a, b);
        }
        if (iequals(name, "ncr")) return calc_ncr(a, b, ps);
        if (iequals(name, "npr")) return calc_npr(a, b, ps);
        if (iequals(name, "atan2")) return from_radians(atan2(a, b), ps->angle_mode);
        if (iequals(name, "hypot")) return hypot(a, b);
        if (iequals(name, "root")) {
            if (a == 0.0) {
                set_error(ps, "0th root is undefined");
                return 0.0;
            }
            if (b < 0.0 && fabs(fmod(a, 2.0)) < 1e-9) {
                set_error(ps, "Even root of negative number");
                return 0.0;
            }
            return (b < 0.0) ? -pow(-b, 1.0 / a) : pow(b, 1.0 / a);
        }
        if (iequals(name, "logbase")) {
            if (a <= 0.0 || a == 1.0 || b <= 0.0) {
                set_error(ps, "logbase domain error");
                return 0.0;
            }
            return log(b) / log(a);
        }
    }

    set_error(ps, "Unknown function or invalid argument count");
    return 0.0;
}

static double parse_primary(ParserState *ps) {
    skip_whitespace(ps);
    if (ps->has_error) return 0.0;

    if (*ps->cursor == '(') {
        ps->cursor++;
        double val = parse_expression(ps);
        skip_whitespace(ps);
        if (*ps->cursor != ')') {
            set_error(ps, "Expected closing parenthesis ')'");
            return 0.0;
        }
        ps->cursor++;
        return val;
    }

    if (isdigit((unsigned char)*ps->cursor) || *ps->cursor == '.') {
        char *endptr = NULL;
        errno = 0;
        double val = strtod(ps->cursor, &endptr);
        if (endptr == ps->cursor || errno == ERANGE) {
            set_error(ps, "Invalid numeric literal");
            return 0.0;
        }
        ps->cursor = endptr;
        return val;
    }

    if (isalpha((unsigned char)*ps->cursor) || *ps->cursor == '_') {
        char ident[64];
        size_t idx = 0;
        while ((isalnum((unsigned char)*ps->cursor) || *ps->cursor == '_') && idx < sizeof(ident) - 1) {
            ident[idx++] = *ps->cursor++;
        }
        ident[idx] = '\0';

        skip_whitespace(ps);
        if (*ps->cursor == '(') {
            ps->cursor++;
            double args[4] = {0.0, 0.0, 0.0, 0.0};
            int argc = 0;
            skip_whitespace(ps);
            if (*ps->cursor != ')') {
                while (!ps->has_error) {
                    if (argc >= 4) {
                        set_error(ps, "Too many function arguments");
                        return 0.0;
                    }
                    args[argc++] = parse_expression(ps);
                    skip_whitespace(ps);
                    if (*ps->cursor == ',') {
                        ps->cursor++;
                    } else {
                        break;
                    }
                }
            }
            if (*ps->cursor != ')') {
                set_error(ps, "Expected ')' after function arguments");
                return 0.0;
            }
            ps->cursor++;
            return invoke_function(ident, args, argc, ps);
        }

        if (iequals(ident, "pi")) return M_PI;
        if (iequals(ident, "e")) return M_E;
        if (iequals(ident, "phi")) return GOLDEN_RATIO;
        if (iequals(ident, "ans")) return ps->last_ans;

        set_error(ps, "Unknown identifier");
        return 0.0;
    }

    set_error(ps, "Unexpected token in expression");
    return 0.0;
}

static double parse_postfix(ParserState *ps) {
    double val = parse_primary(ps);
    while (!ps->has_error) {
        skip_whitespace(ps);
        if (*ps->cursor == '!') {
            ps->cursor++;
            val = calc_factorial(val, ps);
        } else {
            break;
        }
    }
    return val;
}

static double parse_unary(ParserState *ps) {
    skip_whitespace(ps);
    if (*ps->cursor == '+') {
        ps->cursor++;
        return parse_unary(ps);
    }
    if (*ps->cursor == '-') {
        ps->cursor++;
        return -parse_unary(ps);
    }
    return parse_postfix(ps);
}

static double parse_power(ParserState *ps) {
    double base = parse_unary(ps);
    skip_whitespace(ps);
    if (!ps->has_error && *ps->cursor == '^') {
        ps->cursor++;
        double exp_val = parse_power(ps);
        base = pow(base, exp_val);
    }
    return base;
}

static double parse_term(ParserState *ps) {
    double left = parse_power(ps);
    while (!ps->has_error) {
        skip_whitespace(ps);
        char op = *ps->cursor;
        if (op == '*' || op == '/' || op == '%') {
            ps->cursor++;
            double right = parse_power(ps);
            if (op == '*') {
                left *= right;
            } else if (op == '/') {
                if (right == 0.0) {
                    set_error(ps, "Division by zero");
                    return 0.0;
                }
                left /= right;
            } else {
                if (right == 0.0) {
                    set_error(ps, "Modulo by zero");
                    return 0.0;
                }
                left = fmod(left, right);
            }
        } else {
            break;
        }
    }
    return left;
}

static double parse_expression(ParserState *ps) {
    double left = parse_term(ps);
    while (!ps->has_error) {
        skip_whitespace(ps);
        char op = *ps->cursor;
        if (op == '+' || op == '-') {
            ps->cursor++;
            double right = parse_term(ps);
            left = (op == '+') ? (left + right) : (left - right);
        } else {
            break;
        }
    }
    return left;
}

static bool evaluate_expression(const char *expr, AngleMode mode, double last_ans, double *out_val, char *err_buf, size_t err_size) {
    ParserState ps;
    ps.cursor = expr;
    ps.angle_mode = mode;
    ps.last_ans = last_ans;
    ps.has_error = false;
    ps.error_msg[0] = '\0';

    double result = parse_expression(&ps);
    skip_whitespace(&ps);
    if (!ps.has_error && *ps.cursor != '\0') {
        set_error(&ps, "Unexpected trailing characters");
    }
    if (!ps.has_error && isnan(result)) {
        set_error(&ps, "Result is undefined (NaN)");
    }
    if (ps.has_error) {
        snprintf(err_buf, err_size, "%s", ps.error_msg);
        return false;
    }
    *out_val = (fabs(result) < 1e-15) ? 0.0 : result;
    return true;
}

static void print_menu(AngleMode mode, double last_ans) {
    printf("\n================================================\n");
    printf("  SCIENTIFIC CALCULATOR IN C (C11 / math.h)\n");
    printf("================================================\n");
    printf("Angle Mode: %s | Last Ans: %.10g\n",
           mode == ANGLE_DEG ? "DEG" : "RAD", last_ans);
    printf("  1. Basic Arithmetic (+, -, *, /, mod)\n");
    printf("  2. Trigonometric (sin, cos, tan, asin, acos, atan)\n");
    printf("  3. Hyperbolic (sinh, cosh, tanh)\n");
    printf("  4. Logarithmic & Exponential (ln, log10, log2, exp, 10^x)\n");
    printf("  5. Powers & Roots (x^y, x^2, sqrt, cbrt, 1/x)\n");
    printf("  6. Combinatorics (n!, nCr, nPr)\n");
    printf("  7. Evaluate Full Expression\n");
    printf("  8. Toggle Angle Mode (DEG / RAD)\n");
    printf("  0. Exit\n");
    printf("Select option: ");
    fflush(stdout);
}

static void run_interactive(void) {
    AngleMode mode = ANGLE_DEG;
    double last_ans = 0.0;
    int choice = -1;

    while (1) {
        print_menu(mode, last_ans);
        int scan_rc = scanf("%d", &choice);
        if (scan_rc == EOF) {
            printf("\n");
            break;
        }
        if (scan_rc != 1) {
            printf("Invalid input. Exiting.\n");
            break;
        }
        int c;
        while ((c = getchar()) != '\n' && c != EOF) {}

        if (choice == 0) {
            printf("Exiting C Scientific Calculator.\n");
            break;
        }

        if (choice == 8) {
            mode = (mode == ANGLE_DEG) ? ANGLE_RAD : ANGLE_DEG;
            printf("Angle mode switched to %s.\n", mode == ANGLE_DEG ? "DEG" : "RAD");
            continue;
        }

        if (choice == 7) {
            char line[MAX_INPUT_LEN];
            printf("Enter expression (e.g., sin(30) + sqrt(144) * 2): ");
            fflush(stdout);
            if (fgets(line, sizeof(line), stdin) == NULL) {
                printf("\n");
                break;
            }
            line[strcspn(line, "\r\n")] = '\0';
            double val = 0.0;
            char err[256];
            if (evaluate_expression(line, mode, last_ans, &val, err, sizeof(err))) {
                last_ans = val;
                printf("Result = %.15g\n", val);
            } else {
                printf("Error: %s\n", err);
            }
            continue;
        }

        double a = 0.0, b = 0.0, res = 0.0;
        char op_buf[32];
        char expr_buf[256];
        char err[256];

        if (choice == 1) {
            printf("Enter operator (+, -, *, /, %%): ");
            fflush(stdout);
            if (scanf("%31s", op_buf) != 1) break;
            printf("Enter two numbers: ");
            fflush(stdout);
            if (scanf("%lf %lf", &a, &b) != 2) break;
            snprintf(expr_buf, sizeof(expr_buf), "(%.15g) %s (%.15g)", a, op_buf, b);
        } else if (choice == 2) {
            printf("Enter function (sin, cos, tan, asin, acos, atan): ");
            fflush(stdout);
            if (scanf("%31s", op_buf) != 1) break;
            printf("Enter value: ");
            fflush(stdout);
            if (scanf("%lf", &a) != 1) break;
            snprintf(expr_buf, sizeof(expr_buf), "%s(%.15g)", op_buf, a);
        } else if (choice == 3) {
            printf("Enter function (sinh, cosh, tanh): ");
            fflush(stdout);
            if (scanf("%31s", op_buf) != 1) break;
            printf("Enter value: ");
            fflush(stdout);
            if (scanf("%lf", &a) != 1) break;
            snprintf(expr_buf, sizeof(expr_buf), "%s(%.15g)", op_buf, a);
        } else if (choice == 4) {
            printf("Enter function (ln, log10, log2, exp, pow10): ");
            fflush(stdout);
            if (scanf("%31s", op_buf) != 1) break;
            printf("Enter value: ");
            fflush(stdout);
            if (scanf("%lf", &a) != 1) break;
            snprintf(expr_buf, sizeof(expr_buf), "%s(%.15g)", op_buf, a);
        } else if (choice == 5) {
            printf("Enter operation (pow, sq, sqrt, cbrt, inv): ");
            fflush(stdout);
            if (scanf("%31s", op_buf) != 1) break;
            if (iequals(op_buf, "pow")) {
                printf("Enter base and exponent: ");
                fflush(stdout);
                if (scanf("%lf %lf", &a, &b) != 2) break;
                snprintf(expr_buf, sizeof(expr_buf), "pow(%.15g, %.15g)", a, b);
            } else {
                printf("Enter value: ");
                fflush(stdout);
                if (scanf("%lf", &a) != 1) break;
                if (iequals(op_buf, "sq")) {
                    snprintf(expr_buf, sizeof(expr_buf), "(%.15g)^2", a);
                } else if (iequals(op_buf, "inv")) {
                    snprintf(expr_buf, sizeof(expr_buf), "1/(%.15g)", a);
                } else {
                    snprintf(expr_buf, sizeof(expr_buf), "%s(%.15g)", op_buf, a);
                }
            }
        } else if (choice == 6) {
            printf("Enter operation (fact, nCr, nPr): ");
            fflush(stdout);
            if (scanf("%31s", op_buf) != 1) break;
            if (iequals(op_buf, "fact")) {
                printf("Enter n: ");
                fflush(stdout);
                if (scanf("%lf", &a) != 1) break;
                snprintf(expr_buf, sizeof(expr_buf), "fact(%.15g)", a);
            } else {
                printf("Enter n and r: ");
                fflush(stdout);
                if (scanf("%lf %lf", &a, &b) != 2) break;
                snprintf(expr_buf, sizeof(expr_buf), "%s(%.15g, %.15g)", op_buf, a, b);
            }
        } else {
            printf("Invalid menu option.\n");
            continue;
        }

        if (evaluate_expression(expr_buf, mode, last_ans, &res, err, sizeof(err))) {
            last_ans = res;
            printf("Result = %.15g\n", res);
        } else {
            printf("Error: %s\n", err);
        }
    }
}

int main(int argc, char *argv[]) {
    if (argc == 1) {
        run_interactive();
        return 0;
    }

    const char *eval_expr = NULL;
    AngleMode mode = ANGLE_DEG;
    double last_ans = 0.0;

    for (int i = 1; i < argc; i++) {
        if (strcmp(argv[i], "--eval") == 0 && i + 1 < argc) {
            eval_expr = argv[++i];
        } else if (strcmp(argv[i], "--deg") == 0) {
            mode = ANGLE_DEG;
        } else if (strcmp(argv[i], "--rad") == 0) {
            mode = ANGLE_RAD;
        } else if (strcmp(argv[i], "--ans") == 0 && i + 1 < argc) {
            last_ans = strtod(argv[++i], NULL);
        } else if (strcmp(argv[i], "--interactive") == 0) {
            run_interactive();
            return 0;
        }
    }

    if (eval_expr == NULL) {
        fprintf(stderr, "Usage: %s [--eval \"expr\"] [--deg|--rad] [--ans val]\n", argv[0]);
        return 1;
    }

    double result = 0.0;
    char err[256];
    if (!evaluate_expression(eval_expr, mode, last_ans, &result, err, sizeof(err))) {
        fprintf(stderr, "Error: %s\n", err);
        return 2;
    }

    printf("%.15g\n", result);
    return 0;
}
