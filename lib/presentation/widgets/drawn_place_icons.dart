import 'package:flutter/material.dart';

/// Map pin drawn in code, used beside the venue name.
class VenuePinMark extends StatelessWidget {
  const VenuePinMark({
    super.key,
    required this.color,
    required this.hole,
    this.size = 16,
  });

  final Color color;
  final Color hole;
  final double size;

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      key: const Key('venue-pin-mark'),
      child: CustomPaint(
        size: Size.square(size),
        painter: _VenuePinPainter(color: color, hole: hole),
      ),
    );
  }
}

class _VenuePinPainter extends CustomPainter {
  const _VenuePinPainter({required this.color, required this.hole});

  final Color color;
  final Color hole;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final pin = Path()
      ..moveTo(w * 0.50, h * 0.98)
      ..cubicTo(w * 0.02, h * 0.55, w * 0.12, h * 0.02, w * 0.50, h * 0.02)
      ..cubicTo(w * 0.88, h * 0.02, w * 0.98, h * 0.55, w * 0.50, h * 0.98)
      ..close();
    canvas.drawPath(pin, Paint()..color = color);
    canvas.drawCircle(
      Offset(w * 0.50, h * 0.36),
      w * 0.14,
      Paint()..color = hole,
    );
  }

  @override
  bool shouldRepaint(covariant _VenuePinPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.hole != hole;
}
