import 'package:flutter/material.dart';

import 'screens/login_screen.dart';

void main() {
  runApp(const ServiceHubApp());
}

class ServiceHubApp extends StatelessWidget {
  const ServiceHubApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ServiceHub',
      debugShowCheckedModeBanner: false, // enlève le bandeau "DEBUG"
      theme: ThemeData(
        // Toute la palette est générée à partir de l'émeraude du site
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF047857)),
      ),
      home: const LoginScreen(), // premier écran affiché
    );
  }
}
